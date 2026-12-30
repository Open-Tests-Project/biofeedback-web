"use strict";

// The neighbours of an interval are the interval itself, the two before it
// and the two after it: five, or those that are there at an end of the run.
const EITHER_SIDE = 2;

/**
 * Feature: which of the times between heartbeats are faults of the sensor.
 * The rule is the one of open-tests-spec, biofeedback/spec.md ("Intervals
 * that are far from their neighbours", of which docs/biofeedback-spec.md is
 * a copy), and this function is held to that repository's cases
 * (tests/shared/interval-mark-cases.json). Pure: a run and a share in, the
 * marks and the runs that are left out; the run is not changed.
 *
 * An interval is marked when it differs from the middle of its neighbours
 * by more than a share of that middle. Nothing is put in the place of a
 * marked interval and nothing is taken out of the run: the marks say which
 * intervals the measures leave out, and a mark ends a run, so that no
 * difference is ever taken across a fault.
 *
 * The share is the caller's to name. The rule's own is 25 percent, and a
 * study's protocol can name another; one that is missing is refused and not
 * taken for 25, as with every value a caller leaves out here.
 *
 * @param {(Array<number>|Uint16Array)} intervals - The run as sent, the
 *   oldest first, each a whole number of 1/1024 of a second
 * @param {number} share - Percent of the middle, a whole number from 1
 * @returns {Object} { ok: true, marked, markedCount, markedPercent, runs }
 *   or { ok: false, reason: "share" }; markedPercent is null for a run of
 *   no interval, which is not the same as 0
 */
module.exports = function markIntervalsFeature(intervals, share) {

    if (!Number.isInteger(share) || share < 1) {
        return { ok: false, reason: "share" };
    }

    const count = intervals.length;
    const marked = [];
    const runs = [];
    let run = [];
    let markedCount = 0;

    for (let at = 0; at < count; at += 1) {

        //=====================
        // Judged against the run as sent: the neighbours are taken from
        // the intervals as they came, whatever was marked before.
        //======================
        const neighbours = [];
        for (let near = Math.max(0, at - EITHER_SIDE); near <= at + EITHER_SIDE && near < count; near += 1) {
            neighbours.push(intervals[near]);
        }
        neighbours.sort(function byIncreasingSize(one, other) {
            return one - other;
        });

        //=====================
        // Twice the middle, and not the middle: where the neighbours are
        // four the middle is halfway between two of them and can end in a
        // half, and twice it is a whole number. Everything below is
        // compared in whole numbers, far inside what a number of JavaScript
        // holds exactly, so no rounding can move a mark.
        //======================
        const half = Math.floor(neighbours.length / 2);
        const twiceMiddle = neighbours.length % 2 === 1
            ? 2 * neighbours[half]
            : neighbours[half - 1] + neighbours[half];

        // Exactly the share is not more than the share: the interval is kept.
        const isMarked = Math.abs(2 * intervals[at] - twiceMiddle) * 100 > share * twiceMiddle;
        marked.push(isMarked);

        if (isMarked) {
            markedCount += 1;
            // Two marks one after the other leave no run between them.
            if (run.length > 0) {
                runs.push(run);
            }
            run = [];
        } else {
            run.push(intervals[at]);
        }
    }
    if (run.length > 0) {
        runs.push(run);
    }

    return {
        ok: true,
        marked: marked,
        markedCount: markedCount,
        markedPercent: count === 0 ? null : markedCount * 100 / count,
        runs: runs
    };
};
