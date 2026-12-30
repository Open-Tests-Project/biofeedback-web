"use strict";

const intervalToMs = require("frontend/src/features/intervalToMs");

// A difference of 52 units or more is more than 50 ms: 51 units are
// 49.8 ms and 52 are 50.8, so no difference is ever exactly 50 ms, and the
// count is taken on the whole numbers.
const OVER_50_MS = 52;

/**
 * Feature: three measures of how much the times between heartbeats vary.
 * The rule is the one of open-tests-spec, biofeedback/spec.md ("Three
 * measures of a run of intervals", of which docs/biofeedback-spec.md is a
 * copy), and this function is held to that repository's cases
 * (tests/shared/interval-measure-cases.json). Pure: a run in, four numbers
 * out; the run is not changed.
 *
 * A run is the intervals of beats that followed one another with none left
 * out, the oldest first, each as the sensor sent it: a whole number of
 * 1/1024 of a second, from 0 to 65535. The function does not judge an
 * interval: a missed beat in the run is measured like any other.
 *
 * @param {(Array<number>|Uint16Array)} intervals - The run, as sent
 * @returns {Object} { sdnnMs, rmssdMs, differencesOver50, pnn50 }; the
 *   three measures are null for a run of fewer than two intervals, which
 *   is not the same as 0
 */
module.exports = function measureIntervalsFeature(intervals) {

    const count = intervals.length;

    let differencesOver50 = 0;
    let squaredDifferences = 0;
    for (let at = 1; at < count; at += 1) {
        const difference = intervals[at] - intervals[at - 1];
        if (Math.abs(difference) >= OVER_50_MS) {
            differencesOver50 += 1;
        }
        squaredDifferences += difference * difference;
    }

    if (count < 2) {
        return { sdnnMs: null, rmssdMs: null, differencesOver50: differencesOver50, pnn50: null };
    }

    //=====================
    // The mean first, then each interval's squared distance from it. The
    // shorter way, the sum of the squares less the square of the sum, is
    // wrong here without a sign: where the intervals are long and nearly
    // alike the answer is what is left between two numbers that are almost
    // the same, and the whole numbers themselves pass what a number of
    // JavaScript holds exactly from about 1,400 intervals of the largest
    // size. The shared cases have runs that show both.
    //======================
    let total = 0;
    for (let at = 0; at < count; at += 1) {
        total += intervals[at];
    }
    const mean = total / count;
    let spread = 0;
    for (let at = 0; at < count; at += 1) {
        const distance = intervals[at] - mean;
        spread += distance * distance;
    }

    return {
        sdnnMs: intervalToMs(Math.sqrt(spread / (count - 1))),
        rmssdMs: intervalToMs(Math.sqrt(squaredDifferences / (count - 1))),
        differencesOver50: differencesOver50,
        // A percentage of the intervals, not of the differences: the
        // standard the measure goes back to divides by the intervals.
        pnn50: differencesOver50 * 100 / count
    };
};
