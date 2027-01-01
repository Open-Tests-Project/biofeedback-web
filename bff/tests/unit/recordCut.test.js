"use strict";

// The record between two marks, held to the cases of the shared
// repository (open-tests-spec, speech/cases), of which
// tests/shared/record-cut-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const cutRecord = require("frontend/src/features/cutRecord");

const copy = path.resolve(process.cwd(), "tests", "shared", "record-cut-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

const USUAL = { values: 1000, longestGapMs: 50 };
const REASONS = ["gap", "longest-gap", "marks", "no-length", "order", "outside", "sample", "samples", "settings", "time",
    "too-close", "too-few-samples", "value", "values"];

// The shared repository's own words for how near is right: a value to a
// thousand-millionth of the size of the recording's values, or of 1 where
// that is smaller; the duration to a thousand-millionth of itself, or of
// a millisecond where it is shorter than one; the count exactly.
function assertGives(found, one) {
    const where = one.name;
    assert.deepEqual(Object.keys(found).sort(), ["durationMs", "ok", "samples", "values"], where);
    assert.equal(found.ok, true, where);
    assert.equal(found.samples, one.gives.samples, where);
    assert.equal(found.values.length, one.gives.values.length, where);
    let size = 1;
    for (const sample of one.samples) {
        size = Math.max(size, Math.abs(sample[1]));
    }
    for (let place = 0; place < found.values.length; place += 1) {
        assert.ok(Math.abs(found.values[place] - one.gives.values[place]) <= 1e-9 * size,
            where + ", value " + (place + 1) + ": " + found.values[place] + " is not " + one.gives.values[place]);
    }
    assert.ok(Math.abs(found.durationMs - one.gives.durationMs) <= 1e-9 * Math.max(1, one.gives.durationMs), where + ", durationMs");
}

// A phrase as a camera might give it: a picture about every 33 ms, a
// little early or late, the value a slow wave.
function recording(pictures) {
    const samples = [];
    for (let place = 0; place < pictures; place += 1) {
        samples.push([1000 + place * 33.3 + (place % 3 - 1) * 2.5, Math.sin(place / 4)]);
    }
    return samples;
}

test("every shared case gives what the shared repository says, or is refused for its reason", function () {
    assert.equal(shared.format, "open-tests/record-cut-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 96);
    let given = 0;
    const reasons = new Set();
    for (const one of shared.cases) {
        const found = cutRecord(one.settings, one.samples, one.startMs, one.endMs);
        if (one.refused !== undefined) {
            assert.deepEqual(found, { ok: false, reason: one.refused }, one.name);
            reasons.add(one.refused);
            continue;
        }
        given += 1;
        assertGives(found, one);
    }
    assert.ok(given >= 41);
    assert.deepEqual(Array.from(reasons).sort(), REASONS);
});

test("a recording, its settings and its samples are not changed by being cut", function () {
    const samples = recording(40);
    const before = JSON.stringify(samples);
    const settings = { values: 100, longestGapMs: 50 };
    cutRecord(settings, samples, 1100, 2100);
    assert.equal(JSON.stringify(samples), before);
    assert.deepEqual(settings, { values: 100, longestGapMs: 50 });
});

test("the first value is at the first mark and the last at the second, and the record has the stated number of values", function () {
    const samples = recording(60);
    const found = cutRecord(USUAL, samples, 1200.25, 2600.75);
    assert.equal(found.ok, true);
    assert.equal(found.values.length, 1000);
    assert.equal(found.durationMs, 1400.5);
    const ends = cutRecord({ values: 2, longestGapMs: 50 }, samples, 1200.25, 2600.75);
    assert.equal(found.values[0], ends.values[0]);
    assert.equal(found.values[999], ends.values[1]);
});

test("marks on two samples give those samples' values as they are", function () {
    const samples = recording(60);
    const found = cutRecord(USUAL, samples, samples[5][0], samples[40][0]);
    assert.equal(found.values[0], samples[5][1]);
    assert.equal(found.values[999], samples[40][1]);
    assert.equal(found.samples, 36);
});

// Not to a thousand-millionth but as they are: a value on a sample is not
// worked out. Among the shared cases are samples whose values would come
// out a hair off if it were (0.1 + (0.7 - 0.1) is not 0.7), and records
// whose last time would fall a hair before the second mark.
test("in every shared case a mark on a sample gives that sample's value, digit for digit", function () {
    let onFirst = 0;
    let onSecond = 0;
    for (const one of shared.cases) {
        if (one.gives === undefined) {
            continue;
        }
        const found = cutRecord(one.settings, one.samples, one.startMs, one.endMs);
        for (const sample of one.samples) {
            if (sample[0] === one.startMs) {
                assert.equal(found.values[0], sample[1], one.name);
                onFirst += 1;
            }
            if (sample[0] === one.endMs) {
                assert.equal(found.values[found.values.length - 1], sample[1], one.name);
                onSecond += 1;
            }
        }
        // And what the reference wrote is what is found, digit for digit,
        // at the two ends.
        assert.equal(found.values[0], one.gives.values[0], one.name);
        assert.equal(found.values[found.values.length - 1], one.gives.values[one.gives.values.length - 1], one.name);
    }
    assert.ok(onFirst >= 10 && onSecond >= 10);
});

test("every value lies between the two samples around its time", function () {
    const samples = recording(60);
    const found = cutRecord(USUAL, samples, 1200, 2600);
    let place = 0;
    for (let at = 0; at < 1000; at += 1) {
        const time = 1200 + 1400 * at / 999;
        while (samples[place + 1][0] < time) {
            place += 1;
        }
        const low = Math.min(samples[place][1], samples[place + 1][1]);
        const high = Math.max(samples[place][1], samples[place + 1][1]);
        assert.ok(found.values[at] >= low - 1e-12 && found.values[at] <= high + 1e-12, "value " + at);
    }
});

test("a lost picture is a gap under the usual 50 ms, and none where the longest gap is set to 70", function () {
    const samples = recording(60);
    samples.splice(20, 1);
    assert.deepEqual(cutRecord(USUAL, samples, 1200, 2600), { ok: false, reason: "gap" });
    assert.equal(cutRecord({ values: 1000, longestGapMs: 70 }, samples, 1200, 2600).ok, true);
    // The lost picture is no concern of a record that does not reach it.
    assert.equal(cutRecord(USUAL, samples, 1000, 1500).ok, true);
});

test("a recording far longer than any shared case is cut in the same way from its start and from late in it", function () {
    const early = recording(3000);
    const late = early.map(function (sample) {
        return [sample[0] + 36000000, sample[1]];
    });
    const first = cutRecord(USUAL, early, 50000, 90000);
    const second = cutRecord(USUAL, late, 36050000, 36090000);
    assert.equal(first.ok, true);
    assert.equal(second.samples, first.samples);
    for (let place = 0; place < 1000; place += 1) {
        assert.ok(Math.abs(second.values[place] - first.values[place]) <= 1e-9, "value " + place);
    }
});
