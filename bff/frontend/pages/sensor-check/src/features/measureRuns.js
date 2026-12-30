"use strict";

const markIntervals = require("frontend/src/features/markIntervals");
const measureRecording = require("frontend/src/features/measureRecording");

/**
 * Feature: the measures of what a sensor sent, with its faults left out.
 * Pure: no run is changed.
 * The two rules of the shared repository one after the other
 * (docs/biofeedback-spec.md): every run is judged as it was sent, each
 * interval against its neighbours in its own run, and the runs that the
 * marks leave are measured together.
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.runs - The runs as sent
 * @param {number} inputs.share - The share of the rule on faults, in percent
 * @returns {Object} { ok: true, received, markedCount, markedPercent,
 *   measures } with measures as measureRecording gives them, and
 *   markedPercent null when nothing was received; or { ok: false, reason }
 *   when the share is not one the rule takes
 */
module.exports = function measureRunsFeature(inputs) {

    // The share is looked at before any run, so that a share that is not
    // one is refused also when nothing was received yet.
    const refused = markIntervals([], inputs.share);
    if (refused.ok !== true) {
        return { ok: false, reason: refused.reason };
    }

    let received = 0;
    let markedCount = 0;
    const left = [];
    for (const run of inputs.runs) {
        const judged = markIntervals(run, inputs.share);
        received += run.length;
        markedCount += judged.markedCount;
        for (const kept of judged.runs) {
            left.push(kept);
        }
    }

    return {
        ok: true,
        received: received,
        markedCount: markedCount,
        markedPercent: received === 0 ? null : markedCount * 100 / received,
        measures: measureRecording(left)
    };
};
