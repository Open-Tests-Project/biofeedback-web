"use strict";

/**
 * Feature: a list of marks with one start or one end moved. Pure: the
 * list given is not changed. The mark keeps what was proposed for it.
 * @param {Object} inputs
 * @param {Array<Object>} inputs.marks - Each { startMs, endMs, proposed }
 * @param {number} inputs.place - Which mark, counted from 0
 * @param {string} inputs.side - "start" or "end"
 * @param {number} inputs.ms - Where to
 * @returns {Array<Object>}
 */
module.exports = function setMarkTimeFeature(inputs) {
    return inputs.marks.map(function moved(mark, place) {
        if (place !== inputs.place) {
            return mark;
        }
        return {
            startMs: inputs.side === "start" ? inputs.ms : mark.startMs,
            endMs: inputs.side === "end" ? inputs.ms : mark.endMs,
            proposed: mark.proposed
        };
    });
};
