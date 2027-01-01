"use strict";

/**
 * Feature: the pace of the breathing as the page says it. Pure.
 * Each number is rounded here for the eye, to a tenth, and written in the
 * page's language by the page.
 * @param {Object} inputs
 * @param {boolean} inputs.ready - Whether the page has a protocol it can run
 * @param {number} inputs.inMs - The time breathing in, in milliseconds
 * @param {number} inputs.outMs - The time breathing out, in milliseconds
 * @param {number} inputs.totalMs - The whole time, in milliseconds
 * @returns {{textKey: string, values: Object}}
 */
module.exports = function describeSettingsFeature(inputs) {
    // A protocol file this page cannot run has no pace to say.
    if (inputs.ready !== true) {
        return { textKey: "pacer_protocol_refused", values: {} };
    }
    function tenth(value) {
        return Math.round(value * 10) / 10;
    }
    return {
        textKey: "pacer_settings_value",
        values: {
            pace: tenth(60000 / (inputs.inMs + inputs.outMs)),
            in: tenth(inputs.inMs / 1000),
            out: tenth(inputs.outMs / 1000),
            minutes: tenth(inputs.totalMs / 60000)
        }
    };
};
