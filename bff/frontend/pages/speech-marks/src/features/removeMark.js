"use strict";

/**
 * Feature: a list of marks without one of them. Pure: the list given is
 * not changed.
 * @param {Object} inputs
 * @param {Array<Object>} inputs.marks
 * @param {number} inputs.place - Which mark, counted from 0
 * @returns {Array<Object>}
 */
module.exports = function removeMarkFeature(inputs) {
    return inputs.marks.filter(function kept(mark, place) {
        return place !== inputs.place;
    });
};
