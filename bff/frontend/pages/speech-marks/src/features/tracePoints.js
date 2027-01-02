"use strict";

const placeOfTime = require("frontend/pages/speech-marks/src/features/placeOfTime");

/**
 * Feature: a signal as the points of a line in the drawing: time across,
 * and the value up, its smallest at the bottom of a band and its largest
 * at the top. Pure.
 * A signal that never changes is drawn through the middle of its band.
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.samples - [time in ms, value]
 * @param {number} inputs.fromMs - The time at the left edge
 * @param {number} inputs.unitsASecond - How wide a second is drawn
 * @param {number} inputs.top - Where the band begins, from the top
 * @param {number} inputs.height - How high the band is
 * @returns {string} "x,y x,y ...", as a polyline takes them
 */
module.exports = function tracePointsFeature(inputs) {
    let least = Infinity;
    let most = -Infinity;
    for (const sample of inputs.samples) {
        least = Math.min(least, sample[1]);
        most = Math.max(most, sample[1]);
    }
    return inputs.samples.map(function point(sample) {
        const share = most > least ? (sample[1] - least) / (most - least) : 0.5;
        const across = placeOfTime(sample[0], inputs.fromMs, inputs.unitsASecond);
        const down = inputs.top + inputs.height * (1 - share);
        return across.toFixed(1) + "," + down.toFixed(1);
    }).join(" ");
};
