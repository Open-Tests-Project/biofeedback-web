"use strict";

const shapeRecord = require("frontend/pages/speech-marks/src/features/shapeRecord");

/**
 * Feature: the repetitions laid over one another, as lines of one small
 * drawing: each between its marks, brought to the same length and size
 * as the index compares them, from the left edge to the right. Pure.
 * Lines that lie on one another are repetitions cut at the same moments
 * of the phrase; one that goes its own way shows marks that are
 * somewhere else. All lines share one scale, the smallest value of any
 * at the bottom and the largest at the top.
 * @param {Object} inputs
 * @param {Array<(Array<number>|null)>} inputs.records - For each mark its
 *   record, or null where it gave none, as measureMarks gives them
 * @param {Object} inputs.index - The settings of the index
 * @param {number} inputs.width - How wide the drawing is
 * @param {number} inputs.height - How high
 * @param {number} inputs.drawn - How many points of a line are drawn
 * @returns {Array<(string|null)>} For each mark "x,y x,y ...", as a
 *   polyline takes them, or null
 */
module.exports = function overlayLinesFeature(inputs) {
    const shapes = inputs.records.map(function shaped(record) {
        return record === null ? null : shapeRecord(record, inputs.index);
    });
    let least = Infinity;
    let most = -Infinity;
    for (const shape of shapes) {
        for (const value of shape === null ? [] : shape) {
            least = Math.min(least, value);
            most = Math.max(most, value);
        }
    }
    return shapes.map(function line(shape) {
        if (shape === null) {
            return null;
        }
        const points = [];
        for (let place = 0; place < inputs.drawn; place += 1) {
            const value = shape[Math.round(place * (shape.length - 1) / (inputs.drawn - 1))];
            const across = place / (inputs.drawn - 1) * inputs.width;
            const down = inputs.height * (1 - (value - least) / (most - least));
            points.push(across.toFixed(1) + "," + down.toFixed(1));
        }
        return points.join(" ");
    });
};
