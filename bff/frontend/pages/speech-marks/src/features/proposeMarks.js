"use strict";

const speedOf = require("frontend/pages/speech-marks/src/features/speedOf");

// The lips start to move before the voice is heard, and a last opening
// can end after it: how far around a stretch of voice an opening is
// looked for.
const BEFORE_MS = 300;
const AFTER_MS = 150;
// An opening counts when it is at least this share as fast as the
// fastest one around the stretch.
const FAST_ENOUGH = 0.35;

/**
 * Feature: where the repetitions of a phrase may lie in a recording: for
 * each stretch of voice, a start at the fastest point of the first
 * opening of the lips and an end at the fastest point of the last. Pure.
 *
 * That is where the laboratory the index comes from puts its marks, by a
 * person on a screen. Here it is a proposal, made from one recording's
 * own numbers, for a person to correct: it is not a rule of the project,
 * and nothing is measured from a mark a person has not seen. Where fewer
 * than two openings are found around a stretch of voice, the stretch's
 * own start and end are proposed, as far as the lips' signal reaches.
 *
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.lips - [time in ms, opening]
 * @param {Array<Array<number>>} inputs.voice - Stretches, as findVoice
 *   gives them
 * @returns {Array<Object>} { startMs, endMs }, the earliest first
 */
module.exports = function proposeMarksFeature(inputs) {
    const lips = inputs.lips;
    if (lips.length < 2) {
        return [];
    }
    const first = lips[0][0];
    const last = lips[lips.length - 1][0];
    const speeds = speedOf(lips);

    const marks = [];
    for (const stretch of inputs.voice) {
        const around = [];
        for (let place = 0; place < speeds.length; place += 1) {
            if (speeds[place][0] >= stretch[0] - BEFORE_MS && speeds[place][0] <= stretch[1] + AFTER_MS) {
                around.push(place);
            }
        }
        let top = 0;
        for (const place of around) {
            top = Math.max(top, speeds[place][1]);
        }
        // A fastest point: faster than the sample before and no slower
        // than the one after.
        const openings = around.filter(function fastest(place) {
            const speed = speeds[place][1];
            return top > 0 && speed >= FAST_ENOUGH * top
                && (place === 0 || speed > speeds[place - 1][1])
                && (place === speeds.length - 1 || speed >= speeds[place + 1][1]);
        });
        let startMs = Math.max(first, stretch[0]);
        let endMs = Math.min(last, stretch[1]);
        if (openings.length >= 2) {
            startMs = speeds[openings[0]][0];
            endMs = speeds[openings[openings.length - 1]][0];
        }
        if (endMs > startMs) {
            marks.push({ startMs: startMs, endMs: endMs });
        }
    }
    return marks;
};
