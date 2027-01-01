"use strict";

const hasExactlyKeys = require("frontend/src/features/hasExactlyKeys");
const isWholeNumber = require("frontend/src/features/isWholeNumber");

const MOST_VALUES = 10000;
// A day in milliseconds: no time is later.
const LATEST = 86400000;
// No value is further from zero than this.
const FARTHEST = 1000000;
// Two samples the record lies between are no closer than one part in this
// many of its length.
const CLOSEST = 100000;

/**
 * Feature: the record that lies between two marks in a recording: a
 * stated number of values at times evenly spaced from the first mark to
 * the second, each on the straight line between the two samples around
 * its time.
 * The rule is the one of open-tests-spec, speech/spec.md ("The record
 * between two marks", of which docs/speech-spec.md is a copy), and this
 * function is held to that repository's cases
 * (tests/shared/record-cut-cases.json). Pure: nothing given is changed.
 *
 * Nothing is given a default: settings that lack one of the two are
 * refused.
 *
 * @param {Object} settings - { values, longestGapMs }: how many values the
 *   record gets, and how far apart two samples may be where the record
 *   lies between them
 * @param {Array<Array<number>>} samples - The recording, the earliest
 *   first, each sample its time in milliseconds and its value
 * @param {number} startMs - The first mark
 * @param {number} endMs - The second mark
 * @returns {Object} { ok: true, values, durationMs, samples }, the last
 *   being how many samples lie from the first mark to the second, or
 *   { ok: false, reason } with a reason of the shared rule's table
 */
module.exports = function cutRecordFeature(settings, samples, startMs, endMs) {

    //=====================
    // The refusals, in the order of the shared rule: the settings, the
    // samples from the earliest, the marks, and last the samples around
    // the record.
    //======================
    if (!hasExactlyKeys(settings, ["values", "longestGapMs"])) {
        return { ok: false, reason: "settings" };
    }
    if (!isWholeNumber(settings.values) || settings.values < 2 || settings.values > MOST_VALUES) {
        return { ok: false, reason: "values" };
    }
    if (typeof settings.longestGapMs !== "number" || !(settings.longestGapMs > 0 && settings.longestGapMs <= LATEST)) {
        return { ok: false, reason: "longest-gap" };
    }
    if (!Array.isArray(samples)) {
        return { ok: false, reason: "samples" };
    }
    if (samples.length < 2) {
        return { ok: false, reason: "too-few-samples" };
    }
    for (let place = 0; place < samples.length; place += 1) {
        const sample = samples[place];
        if (!Array.isArray(sample) || sample.length !== 2) {
            return { ok: false, reason: "sample" };
        }
        if (typeof sample[0] !== "number" || !(sample[0] >= 0 && sample[0] <= LATEST)) {
            return { ok: false, reason: "time" };
        }
        if (typeof sample[1] !== "number" || !(sample[1] >= -FARTHEST && sample[1] <= FARTHEST)) {
            return { ok: false, reason: "value" };
        }
        if (place > 0 && sample[0] <= samples[place - 1][0]) {
            return { ok: false, reason: "order" };
        }
    }
    for (const mark of [startMs, endMs]) {
        if (typeof mark !== "number" || !(mark >= 0 && mark <= LATEST)) {
            return { ok: false, reason: "marks" };
        }
    }
    if (endMs <= startMs) {
        return { ok: false, reason: "no-length" };
    }
    const last = samples.length - 1;
    if (startMs < samples[0][0] || endMs > samples[last][0]) {
        return { ok: false, reason: "outside" };
    }
    // A gap and two samples too close count only where the record is,
    // and a gap anywhere along it is looked for before two that are close.
    const length = endMs - startMs;
    let tooClose = false;
    for (let place = 0; place < last; place += 1) {
        const earlier = samples[place][0];
        const later = samples[place + 1][0];
        if (earlier < endMs && later > startMs) {
            if (later - earlier > settings.longestGapMs) {
                return { ok: false, reason: "gap" };
            }
            if ((later - earlier) * CLOSEST < length) {
                tooClose = true;
            }
        }
    }
    if (tooClose) {
        return { ok: false, reason: "too-close" };
    }

    //=====================
    // The record. Every time is counted from the first mark: late in a
    // long recording a time has few digits left after the point, and how
    // far a time lies from a sample is a small difference of two large
    // numbers. Counted from the mark the numbers are small.
    //======================
    const count = settings.values;
    const since = samples.map(function (sample) {
        return sample[0] - startMs;
    });
    const record = [];
    let before = 0;
    for (let place = 0; place < count; place += 1) {
        // The last value is at the second mark itself, and not at a time
        // worked out that could lie a hair after it.
        const at = place === count - 1 ? length : length * place / (count - 1);
        // The last sample at or before this time, and never the very last
        // one. The times of the values only go forward, so the walk along
        // the recording goes on from where it was.
        while (before < last - 1 && since[before + 1] <= at) {
            before += 1;
        }
        const low = samples[before][1];
        const high = samples[before + 1][1];
        if (at >= since[before + 1]) {
            // On the very last sample: its value as it is.
            record.push(high);
        } else {
            const share = (at - since[before]) / (since[before + 1] - since[before]);
            record.push(low + (high - low) * share);
        }
    }

    let inside = 0;
    for (const sample of samples) {
        if (sample[0] >= startMs && sample[0] <= endMs) {
            inside += 1;
        }
    }
    return { ok: true, values: record, durationMs: length, samples: inside };
};
