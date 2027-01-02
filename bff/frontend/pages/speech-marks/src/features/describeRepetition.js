"use strict";

// Why a repetition is left out, as the page says it. Every other reason
// of the two shared rules is said with its own name.
const REFUSALS = {
    "no-length": "marks_given_no_length",
    "outside": "marks_given_outside",
    "gap": "marks_given_gap",
    "flat-record": "marks_given_flat"
};

/**
 * Feature: what the page says of one repetition: its number, what the
 * marks gave, and where the marks come from. Pure.
 * @param {Object} inputs
 * @param {number} inputs.number - Counted from 1
 * @param {Object} inputs.mark - { startMs, endMs, proposed }
 * @param {Object} inputs.given - As measureMarks gives it for this mark
 * @param {number} inputs.longestGapMs - The setting of the rule that cuts
 * @returns {Object} { title, given, origin }, each { textKey, values };
 *   given also has "state": ok or error
 */
module.exports = function describeRepetitionFeature(inputs) {
    const mark = inputs.mark;
    let origin = "marks_origin_added";
    if (mark.proposed !== null) {
        origin = mark.proposed.startMs === mark.startMs && mark.proposed.endMs === mark.endMs ? "marks_origin_proposed" : "marks_origin_moved";
    }
    let given = {
        textKey: "marks_given_taken",
        values: { length: Math.round(inputs.given.durationMs), pictures: inputs.given.samples },
        state: "ok"
    };
    if (!inputs.given.ok) {
        given = {
            textKey: Object.hasOwn(REFUSALS, inputs.given.reason) ? REFUSALS[inputs.given.reason] : "marks_given_other",
            values: { gap: inputs.longestGapMs, reason: inputs.given.reason },
            state: "error"
        };
    }
    return {
        title: { textKey: "marks_repetition_title", values: { number: inputs.number } },
        given: given,
        origin: { textKey: origin, values: {} }
    };
};
