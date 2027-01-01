"use strict";

const hasExactlyKeys = require("frontend/src/features/hasExactlyKeys");
const heightOf = require("frontend/src/features/heightOf");
const isWholeNumber = require("frontend/src/features/isWholeNumber");
const sizeRecord = require("frontend/src/features/sizeRecord");
const spreadOf = require("frontend/src/features/spreadOf");
const steadyRecord = require("frontend/src/features/steadyRecord");
const stretchRecord = require("frontend/src/features/stretchRecord");
const sumOf = require("frontend/src/features/sumOf");

const SETTINGS = ["points", "firstPoint", "step", "order", "divisor"];
const MOST_POINTS = 10000;
const ORDERS = ["time-first", "size-first"];
const DIVISORS = ["one-less", "count"];
// No value is further from zero than this.
const FARTHEST = 1000000;
// A record keeps one part in this many of its height on its points, or it
// is flat.
const KEPT = 1000;

/**
 * Feature: the spatiotemporal index of a set of records: how much the
 * repetitions of a phrase differ from one another once each is brought to
 * the same length and the same size.
 * The rule is the one of open-tests-spec, speech/spec.md ("The index of a
 * set of records", of which docs/speech-spec.md is a copy), and this
 * function is held to that repository's cases
 * (tests/shared/spatiotemporal-index-cases.json). Pure: nothing given is
 * changed.
 *
 * Nothing is given a default: settings that lack one of the five are
 * refused. The usual ones are 1000 points, from point 20, every 20, the
 * time first, divided by one less; a result is reported with its settings.
 *
 * @param {Object} settings - { points, firstPoint, step, order, divisor }
 * @param {Array<Array<number>>} records - One record for each repetition,
 *   its values evenly spaced in time
 * @returns {Object} { ok: true, records, deviations, index }: how many
 *   records there were, the standard deviation across them at each point
 *   taken, and their sum; or { ok: false, reason } with a reason of the
 *   shared rule's table
 */
module.exports = function measureSpatiotemporalIndexFeature(settings, records) {

    //=====================
    // The refusals, in the order of the shared rule: the five settings,
    // then the records one after the other, and in one record its length,
    // its values, and whether it is flat.
    //======================
    if (!hasExactlyKeys(settings, SETTINGS)) {
        return { ok: false, reason: "settings" };
    }
    const points = settings.points;
    if (!isWholeNumber(points) || points < 2 || points > MOST_POINTS) {
        return { ok: false, reason: "points" };
    }
    if (!isWholeNumber(settings.firstPoint) || settings.firstPoint < 1 || settings.firstPoint > points) {
        return { ok: false, reason: "first-point" };
    }
    if (!isWholeNumber(settings.step) || settings.step < 1 || settings.step > points) {
        return { ok: false, reason: "step" };
    }
    if (!ORDERS.includes(settings.order)) {
        return { ok: false, reason: "order" };
    }
    if (!DIVISORS.includes(settings.divisor)) {
        return { ok: false, reason: "divisor" };
    }
    if (!Array.isArray(records)) {
        return { ok: false, reason: "records" };
    }
    if (records.length < 2) {
        return { ok: false, reason: "too-few-records" };
    }
    const timeFirst = settings.order === "time-first";
    const oneLess = settings.divisor === "one-less";
    const made = [];
    for (const record of records) {
        if (!Array.isArray(record)) {
            return { ok: false, reason: "record" };
        }
        if (record.length < 2) {
            return { ok: false, reason: "short-record" };
        }
        for (const value of record) {
            if (typeof value !== "number" || !(value >= -FARTHEST && value <= FARTHEST)) {
                return { ok: false, reason: "value" };
            }
        }
        if (heightOf(record) === 0) {
            return { ok: false, reason: "flat-record" };
        }
        if (timeFirst) {
            // Stretched first, a record is sized by what its points hold,
            // and they have to hold enough of it: a thousandth of its
            // height. Steadied before the stretch, because a point between
            // two values is worked out from their difference.
            const steady = steadyRecord(record);
            const onPoints = stretchRecord(steady, points);
            if (heightOf(onPoints) * KEPT < heightOf(steady)) {
                return { ok: false, reason: "flat-record" };
            }
            made.push(sizeRecord(onPoints, oneLess));
        } else {
            made.push(stretchRecord(sizeRecord(record, oneLess), points));
        }
    }

    // The points are counted from 1 here, as in the words of the rule.
    const deviations = [];
    for (let place = settings.firstPoint; place <= points; place += settings.step) {
        deviations.push(spreadOf(made.map(function (record) {
            return record[place - 1];
        }), oneLess));
    }
    return { ok: true, records: records.length, deviations: deviations, index: sumOf(deviations) };
};
