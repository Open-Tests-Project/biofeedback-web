"use strict";

// A stretch shorter than this is not a phrase, and a pause shorter than
// this is inside one: the lips close for a moment within a word.
const SHORTEST_MS = 300;
const JOINED_UNDER_MS = 250;
// The room and the voice, as shares of the windows from the quietest.
const QUIET = 0.10;
const LOUD = 0.95;

/**
 * Feature: where in a recording a voice is heard: the stretches in which
 * the loudness stays above the line halfway between the room's and the
 * voice's own. Pure.
 * It is a help for proposing where a repetition lies, and no more: it
 * goes by one recording's own quiet and loud, and a faint voice or a
 * noisy room misleads it. A person has the last word on every mark.
 * @param {Array<Array<number>>} loudness - [time in ms, decibels], the
 *   earliest first
 * @returns {Array<Array<number>>} Stretches [start in ms, end in ms]
 */
module.exports = function findVoiceFeature(loudness) {
    const sorted = loudness.map(function level(sample) {
        return sample[1];
    }).sort(function upwards(a, b) {
        return a - b;
    });
    function share(part) {
        return sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))];
    }
    const line = (share(QUIET) + share(LOUD)) / 2;

    const above = [];
    let begun = null;
    for (const sample of loudness) {
        if (sample[1] > line && begun === null) {
            begun = sample[0];
        } else if (sample[1] <= line && begun !== null) {
            above.push([begun, sample[0]]);
            begun = null;
        }
    }
    if (begun !== null) {
        above.push([begun, loudness[loudness.length - 1][0]]);
    }

    const joined = [];
    for (const stretch of above) {
        const last = joined[joined.length - 1];
        if (last !== undefined && stretch[0] - last[1] < JOINED_UNDER_MS) {
            last[1] = stretch[1];
        } else {
            joined.push(stretch);
        }
    }
    return joined.filter(function longEnough(stretch) {
        return stretch[1] - stretch[0] >= SHORTEST_MS;
    });
};
