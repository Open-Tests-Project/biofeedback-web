"use strict";

const intervalToMs = require("frontend/src/features/intervalToMs");

// A difference of 52 units or more is more than 50 ms: 51 units are
// 49.8 ms and 52 are 50.8, so no difference is ever exactly 50 ms, and the
// count is taken on the whole numbers.
const OVER_50_MS = 52;

/**
 * Feature: the three measures of a recording that is left in several runs.
 * The rule is the one of open-tests-spec, biofeedback/spec.md ("The
 * measures of a recording in several runs", of which
 * docs/biofeedback-spec.md is a copy), and this function is held to that
 * repository's cases (tests/shared/recording-measure-cases.json). Pure:
 * runs in, seven numbers out; no run is changed.
 *
 * A recording from which faults were left out is several runs, in their
 * order, each the intervals as the sensor sent them. SDNN is taken over
 * the intervals of all the runs together. RMSSD and the count are taken
 * from the differences inside each run: the last interval of a run and the
 * first of the next were not neighbours, and nothing is taken across. A
 * run of no interval counts for nothing. A recording in one run gives what
 * measureIntervals gives that run.
 *
 * @param {Array<(Array<number>|Uint16Array)>} runs - The runs, as sent
 * @returns {Object} { sdnnMs, rmssdMs, differencesOver50, pnn50,
 *   intervals, differences, runs }; sdnnMs is null with fewer than two
 *   intervals, rmssdMs and pnn50 are null where there is no difference,
 *   and null is not the same as 0
 */
module.exports = function measureRecordingFeature(runs) {

    let intervals = 0;
    let differences = 0;
    let held = 0;
    let total = 0;
    let differencesOver50 = 0;
    let squaredDifferences = 0;
    for (const run of runs) {
        if (run.length === 0) {
            continue;
        }
        held += 1;
        intervals += run.length;
        differences += run.length - 1;
        total += run[0];
        for (let at = 1; at < run.length; at += 1) {
            const difference = run[at] - run[at - 1];
            if (Math.abs(difference) >= OVER_50_MS) {
                differencesOver50 += 1;
            }
            squaredDifferences += difference * difference;
            total += run[at];
        }
    }

    //=====================
    // The mean first, then each interval's squared distance from it, as in
    // measureIntervals and for its reasons: the shorter way, the sum of the
    // squares less the square of the sum, loses its digits where the
    // intervals are long and nearly alike, and passes what a number of
    // JavaScript holds exactly on a long recording.
    //======================
    let sdnnMs = null;
    if (intervals >= 2) {
        const mean = total / intervals;
        let spread = 0;
        for (const run of runs) {
            for (let at = 0; at < run.length; at += 1) {
                const distance = run[at] - mean;
                spread += distance * distance;
            }
        }
        sdnnMs = intervalToMs(Math.sqrt(spread / (intervals - 1)));
    }

    return {
        sdnnMs: sdnnMs,
        rmssdMs: differences === 0 ? null : intervalToMs(Math.sqrt(squaredDifferences / differences)),
        differencesOver50: differencesOver50,
        // A percentage of the differences and one more, as decided on
        // 30 December 2026: for one run that is the number of its
        // intervals, and a break takes one from both.
        pnn50: differences === 0 ? null : differencesOver50 * 100 / (differences + 1),
        intervals: intervals,
        differences: differences,
        runs: held
    };
};
