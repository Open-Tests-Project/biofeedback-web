"use strict";

/**
 * Feature: what the page says a click on the drawing will do. Pure.
 * @param {(Object|null)} chosen - { place, side } of the mark a click
 *   moves, the place counted from 0; null when none is chosen
 * @returns {Object} { textKey, values }
 */
module.exports = function describeHintFeature(chosen) {
    if (chosen === null) {
        return { textKey: "marks_hint_none", values: {} };
    }
    return { textKey: chosen.side === "start" ? "marks_hint_start" : "marks_hint_end", values: { number: chosen.place + 1 } };
};
