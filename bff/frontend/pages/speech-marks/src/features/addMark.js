"use strict";

/**
 * Feature: a list of marks with one more, put by a person, in the order
 * of their starts. Pure: the list given is not changed.
 * @param {Object} inputs
 * @param {Array<Object>} inputs.marks - Each { startMs, endMs, proposed }
 * @param {number} inputs.startMs
 * @param {number} inputs.endMs
 * @returns {{marks: Array<Object>, place: number}} The list and where
 *   the new mark is in it, counted from 0
 */
module.exports = function addMarkFeature(inputs) {
    const added = { startMs: inputs.startMs, endMs: inputs.endMs, proposed: null };
    let place = 0;
    while (place < inputs.marks.length && inputs.marks[place].startMs <= inputs.startMs) {
        place += 1;
    }
    return { marks: inputs.marks.slice(0, place).concat([added], inputs.marks.slice(place)), place: place };
};
