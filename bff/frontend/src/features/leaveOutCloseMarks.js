"use strict";

const markFarFromPace = require("frontend/src/features/markFarFromPace");

/**
 * Feature: what is left out of a run of times between heartbeats: the
 * intervals marked as faults, and those between two marks that are close.
 * The rule is the one of open-tests-spec, biofeedback/spec.md ("Intervals
 * between two marks that are close", of which docs/biofeedback-spec.md is a
 * copy), and this function is held to that repository's cases
 * (tests/shared/close-mark-cases.json). Pure: the run is not changed.
 *
 * Where a strap loses the skin, several faults come in a row and the rules
 * that mark cannot be trusted on what lies among them: some faults are not
 * marked. Such a place shows by its marks being close. Where two marked
 * intervals have fewer than `nearerThan` intervals between them that are
 * not marked, those between are left out as well. The marks are those of
 * the rule on faults and of the rule on the pace (markFarFromPace), and
 * stay what they were; an interval left out in this way is not a mark and
 * brings no other with it.
 *
 * The three numbers are the caller's to name. The rules' own are 25
 * percent, 2 spreads and 7 intervals; one that is missing is refused and
 * not taken for those.
 *
 * @param {(Array<number>|Uint16Array)} intervals - The run as sent, the
 *   oldest first, each a whole number of 1/1024 of a second
 * @param {number} share - Percent of the middle, a whole number from 1
 * @param {number} spreads - How many times the spread, in the rule on the
 *   pace, a whole number from 1
 * @param {number} nearerThan - Intervals between two marks, a whole number
 *   from 1; with 1 nothing is left out between two marks
 * @returns {Object} { ok: true, marked, markedCount, leftOut, leftOutCount,
 *   leftOutPercent, runs }, or { ok: false, reason } with the reason
 *   "share", "spreads" or "nearer-than"; leftOutPercent is null for a run
 *   of no interval, which is not the same as 0
 */
module.exports = function leaveOutCloseMarksFeature(intervals, share, spreads, nearerThan) {

    // The share, then the spreads, then the number, as in the shared
    // repository's reference.
    const judged = markFarFromPace(intervals, share, spreads);
    if (judged.ok !== true) {
        return { ok: false, reason: judged.reason };
    }
    if (!Number.isInteger(nearerThan) || nearerThan < 1) {
        return { ok: false, reason: "nearer-than" };
    }

    //=====================
    // From each mark to the next: what lies between them goes when it is
    // fewer than the number. A place between two marks is never a mark
    // itself, so the marks are read from the list that is not changed.
    //======================
    const count = intervals.length;
    const leftOut = judged.marked.slice();
    let before = -1;
    for (let place = 0; place < count; place += 1) {
        if (!judged.marked[place]) {
            continue;
        }
        if (before !== -1 && place - before - 1 < nearerThan) {
            for (let between = before + 1; between < place; between += 1) {
                leftOut[between] = true;
            }
        }
        before = place;
    }

    // The runs that are left: one ends at every interval left out.
    const runs = [];
    let run = [];
    let leftOutCount = 0;
    for (let place = 0; place < count; place += 1) {
        if (leftOut[place]) {
            leftOutCount += 1;
            if (run.length > 0) {
                runs.push(run);
            }
            run = [];
        } else {
            run.push(intervals[place]);
        }
    }
    if (run.length > 0) {
        runs.push(run);
    }

    return {
        ok: true,
        marked: judged.marked,
        markedCount: judged.markedCount,
        leftOut: leftOut,
        leftOutCount: leftOutCount,
        leftOutPercent: count === 0 ? null : leftOutCount * 100 / count,
        runs: runs
    };
};
