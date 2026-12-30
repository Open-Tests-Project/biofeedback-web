"use strict";

const markIntervals = require("frontend/src/features/markIntervals");

// The pace of an interval is taken of the interval itself, the ten before
// it and the ten after it: 21, or those that are there at an end of the
// run. The spread is taken of the interval, the 45 before and the 45 after.
const PACE_EITHER_SIDE = 10;
const SPREAD_EITHER_SIDE = 45;

function byIncreasingSize(one, other) {
    return one - other;
}

function neighboursInOrder(intervals, at, eitherSide) {
    const neighbours = [];
    for (let near = Math.max(0, at - eitherSide); near <= at + eitherSide && near < intervals.length; near += 1) {
        neighbours.push(intervals[near]);
    }
    return neighbours.sort(byIncreasingSize);
}

/**
 * Feature: which of the times between heartbeats are faults of the sensor,
 * by the two rules that mark. The second rule is the one of
 * open-tests-spec, biofeedback/spec.md ("Intervals that are far from the
 * pace around them", of which docs/biofeedback-spec.md is a copy), and
 * this function is held to that repository's cases
 * (tests/shared/pace-mark-cases.json). Pure: the run is not changed.
 *
 * The rule on faults (markIntervals) holds an interval against the middle
 * of five neighbours, and sees nothing where three of the five are faults:
 * a strap off the skin sends several intervals of many seconds, or several
 * short ones, in a row. This rule holds it against more. An interval is
 * far from the pace when it differs from the middle of 21 neighbours by
 * more than a share of that middle, and by more than so many times the
 * spread of 91 neighbours: how wide the middle half of them is. The spread
 * is what keeps the rule from the real beats of slow breathing, where the
 * heart rate swings widely.
 *
 * An interval is marked when either rule marks it.
 *
 * Both numbers are the caller's to name. The rules' own are 25 percent and
 * 2 spreads; one that is missing is refused and not taken for those.
 *
 * @param {(Array<number>|Uint16Array)} intervals - The run as sent, the
 *   oldest first, each a whole number of 1/1024 of a second
 * @param {number} share - Percent of the middle, a whole number from 1
 * @param {number} spreads - How many times the spread, a whole number from 1
 * @returns {Object} { ok: true, farFromPace, marked, markedCount,
 *   markedPercent, runs }, or { ok: false, reason } with the reason "share"
 *   or "spreads"; markedPercent is null for a run of no interval, which is
 *   not the same as 0
 */
module.exports = function markFarFromPaceFeature(intervals, share, spreads) {

    // The share is looked at first and the spreads after it, as in the
    // shared repository's reference: where both are wrong, both say so of
    // the same one.
    const judged = markIntervals(intervals, share);
    if (judged.ok !== true) {
        return { ok: false, reason: judged.reason };
    }
    if (!Number.isInteger(spreads) || spreads < 1) {
        return { ok: false, reason: "spreads" };
    }

    const count = intervals.length;
    const farFromPace = [];
    const marked = [];
    const runs = [];
    let run = [];
    let markedCount = 0;

    for (let at = 0; at < count; at += 1) {

        //=====================
        // Twice the middle of the pace, as in the rule on faults: with an
        // even number of neighbours the middle can end in a half, and
        // twice it is a whole number. Judged against the run as sent.
        //======================
        const pace = neighboursInOrder(intervals, at, PACE_EITHER_SIDE);
        const half = Math.floor(pace.length / 2);
        const twiceMiddle = pace.length % 2 === 1 ? 2 * pace[half] : pace[half - 1] + pace[half];

        //=====================
        // The spread: of the neighbours in order, the one three quarters
        // of the way up less the one a quarter of the way up, the places
        // counted from 0 and each division rounded down.
        //======================
        const around = neighboursInOrder(intervals, at, SPREAD_EITHER_SIDE);
        const spread = around[Math.floor(3 * around.length / 4)] - around[Math.floor(around.length / 4)];

        // Exactly the share, and exactly so many spreads, are not more
        // than them: the interval is kept.
        const apart = Math.abs(2 * intervals[at] - twiceMiddle);
        const isFar = apart * 100 > share * twiceMiddle && apart > 2 * spreads * spread;
        farFromPace.push(isFar);

        const isMarked = isFar || judged.marked[at];
        marked.push(isMarked);
        if (isMarked) {
            markedCount += 1;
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
        farFromPace: farFromPace,
        marked: marked,
        markedCount: markedCount,
        markedPercent: count === 0 ? null : markedCount * 100 / count,
        runs: runs
    };
};
