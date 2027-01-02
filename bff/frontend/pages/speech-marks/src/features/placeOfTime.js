"use strict";

/**
 * Feature: how far from the left of the drawing a time is, in the
 * drawing's own units. Pure.
 * @param {number} ms - A time on the log's clock
 * @param {number} fromMs - The time at the left edge
 * @param {number} unitsASecond - How wide a second is drawn
 * @returns {number}
 */
module.exports = function placeOfTimeFeature(ms, fromMs, unitsASecond) {
    return (ms - fromMs) / 1000 * unitsASecond;
};
