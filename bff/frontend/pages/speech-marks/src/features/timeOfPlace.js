"use strict";

/**
 * Feature: the time at a place of the drawing, the other way round from
 * placeOfTime. Pure.
 * @param {number} place - How far from the left, in the drawing's units
 * @param {number} fromMs - The time at the left edge
 * @param {number} unitsASecond - How wide a second is drawn
 * @returns {number} A time on the log's clock, in ms
 */
module.exports = function timeOfPlaceFeature(place, fromMs, unitsASecond) {
    return fromMs + place / unitsASecond * 1000;
};
