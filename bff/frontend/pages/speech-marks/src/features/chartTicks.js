"use strict";

const placeOfTime = require("frontend/pages/speech-marks/src/features/placeOfTime");

/**
 * Feature: where the seconds are written under the drawing: one for each
 * whole second of the recording, counted from its start. Pure.
 * @param {Object} inputs
 * @param {number} inputs.fromMs - The start of the recording
 * @param {number} inputs.toMs - Its end
 * @param {number} inputs.unitsASecond - How wide a second is drawn
 * @returns {Array<Object>} Each { place, line }: how far from the left,
 *   and what is written there as { textKey, values }
 */
module.exports = function chartTicksFeature(inputs) {
    const ticks = [];
    for (let second = 0; second * 1000 <= inputs.toMs - inputs.fromMs; second += 1) {
        ticks.push({
            place: placeOfTime(inputs.fromMs + second * 1000, inputs.fromMs, inputs.unitsASecond),
            line: { textKey: "marks_tick", values: { value: second } }
        });
    }
    return ticks;
};
