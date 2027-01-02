"use strict";

/**
 * Feature: what the page says of the index: the number, how many
 * repetitions it is made from, and the settings it was worked out with.
 * Pure. No word here says whether an index is large or small: the page
 * gives the number and what it was made from.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.measured - As measureMarks gives it; null
 *   while no file is open
 * @param {Object} inputs.signal - As lipSignal takes it
 * @param {Object} inputs.cut - The settings of the rule that cuts
 * @param {Object} inputs.index - The settings of the index
 * @returns {Object} { index, taken, signal, settings }, each
 *   { textKey, values }
 */
module.exports = function describeIndexFeature(inputs) {
    const lines = {
        index: { textKey: "marks_unknown", values: {} },
        taken: { textKey: "marks_unknown", values: {} },
        signal: {
            textKey: "marks_signal_value",
            values: { upper: inputs.signal.upper, lower: inputs.signal.lower, left: inputs.signal.left, right: inputs.signal.right }
        },
        settings: {
            textKey: "marks_settings_value",
            values: {
                points: inputs.index.points,
                first: inputs.index.firstPoint,
                step: inputs.index.step,
                values: inputs.cut.values,
                gap: inputs.cut.longestGapMs
            }
        }
    };
    if (inputs.measured === null) {
        return lines;
    }
    const taken = inputs.measured.repetitions.filter(function wasTaken(given) {
        return given.ok;
    }).length;
    lines.taken = { textKey: "marks_taken_value", values: { taken: taken, all: inputs.measured.repetitions.length } };
    if (inputs.measured.index.ok) {
        lines.index = { textKey: "marks_index_value", values: { value: inputs.measured.index.index } };
    } else if (inputs.measured.index.reason === "too-few-records") {
        lines.index = { textKey: "marks_index_too_few", values: {} };
    } else {
        lines.index = { textKey: "marks_index_other", values: { reason: inputs.measured.index.reason } };
    }
    return lines;
};
