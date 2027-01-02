"use strict";

/**
 * Feature: what is written on a repetition's band in the drawing: which
 * repetition of the list it is. Pure.
 * @param {number} place - Which mark, counted from 0
 * @returns {Object} { textKey, values }
 */
module.exports = function describeBandFeature(place) {
    return { textKey: "marks_band_label", values: { number: place + 1 } };
};
