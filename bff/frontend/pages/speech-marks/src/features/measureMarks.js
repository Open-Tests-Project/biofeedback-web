"use strict";

const cutRecord = require("frontend/src/features/cutRecord");
const measureSpatiotemporalIndex = require("frontend/src/features/measureSpatiotemporalIndex");

/**
 * Feature: what a set of marks gives: for each pair of marks the record
 * between them, by the shared rule (cutRecord), or why it is refused; and
 * the spatiotemporal index of the records that were taken, by the shared
 * rule (measureSpatiotemporalIndex), or why there is none. Pure.
 * A repetition that is refused is left out of the index and stays in the
 * list with its reason. So does one whose record the index would refuse
 * by itself, as it does a record in which nothing moves: the shared rule
 * refuses a whole set for one such record, and here the others are still
 * measured. Whether a record is one of those is asked of the shared rule,
 * with the record given to it twice, and is decided nowhere else.
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.samples - The signal, [time in ms, value]
 * @param {Array<Object>} inputs.marks - Each { startMs, endMs }
 * @param {Object} inputs.cut - The settings of the rule that cuts
 * @param {Object} inputs.index - The settings of the index
 * @returns {Object} { repetitions, records, index }: each repetition
 *   { ok: true, durationMs, samples } or { ok: false, reason }, the
 *   reason being one of either shared rule; for each mark its record,
 *   or null where it gave none; the index as measureSpatiotemporalIndex
 *   gives it
 */
module.exports = function measureMarksFeature(inputs) {
    const records = [];
    const repetitions = inputs.marks.map(function cutOne(mark) {
        const found = cutRecord(inputs.cut, inputs.samples, mark.startMs, mark.endMs);
        if (!found.ok) {
            records.push(null);
            return found;
        }
        const alone = measureSpatiotemporalIndex(inputs.index, [found.values, found.values]);
        if (!alone.ok) {
            records.push(null);
            return alone;
        }
        records.push(found.values);
        return { ok: true, durationMs: found.durationMs, samples: found.samples };
    });
    const taken = records.filter(function given(record) {
        return record !== null;
    });
    return { repetitions: repetitions, records: records, index: measureSpatiotemporalIndex(inputs.index, taken) };
};
