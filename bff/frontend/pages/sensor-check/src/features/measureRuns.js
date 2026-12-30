"use strict";

const leaveOutCloseMarks = require("frontend/src/features/leaveOutCloseMarks");
const measureRecording = require("frontend/src/features/measureRecording");

/**
 * Feature: the measures of what a sensor sent, with its faults left out.
 * Pure: no run is changed.
 * The rules of the shared repository one after the other
 * (docs/biofeedback-spec.md): every run is judged as it was sent, each
 * interval against its neighbours and against the pace around it in its
 * own run; what lies between two marks that are close is left out with
 * them; and the runs that are left of all of them are measured together.
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.runs - The runs as sent
 * @param {number} inputs.share - The share of the two rules that mark, in
 *   percent
 * @param {number} inputs.spreads - How many times the spread, in the rule
 *   on the pace
 * @param {number} inputs.nearerThan - The number of the rule on marks that
 *   are close, in intervals
 * @returns {Object} { ok: true, received, markedCount, markedPercent,
 *   leftOutCount, leftOutPercent, measures } with measures as
 *   measureRecording gives them, and the percentages null when nothing was
 *   received; or { ok: false, reason } when one of the three numbers is
 *   not one the rules take
 */
module.exports = function measureRunsFeature(inputs) {

    // The three numbers are looked at before any run, so that one that is
    // not right is refused also when nothing was received yet.
    const refused = leaveOutCloseMarks([], inputs.share, inputs.spreads, inputs.nearerThan);
    if (refused.ok !== true) {
        return { ok: false, reason: refused.reason };
    }

    let received = 0;
    let markedCount = 0;
    let leftOutCount = 0;
    const left = [];
    for (const run of inputs.runs) {
        const judged = leaveOutCloseMarks(run, inputs.share, inputs.spreads, inputs.nearerThan);
        received += run.length;
        markedCount += judged.markedCount;
        leftOutCount += judged.leftOutCount;
        for (const kept of judged.runs) {
            left.push(kept);
        }
    }

    return {
        ok: true,
        received: received,
        markedCount: markedCount,
        markedPercent: received === 0 ? null : markedCount * 100 / received,
        leftOutCount: leftOutCount,
        leftOutPercent: received === 0 ? null : leftOutCount * 100 / received,
        measures: measureRecording(left)
    };
};
