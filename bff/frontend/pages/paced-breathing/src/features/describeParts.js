"use strict";

/**
 * Feature: the parts of the session as the page says them before the
 * start: how long it is in all, and each block in its order. Pure.
 * Each number is rounded here for the eye, to a tenth, and written in the
 * page's language by the page.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.plan - As planBlocks gives its data, or
 *   null when the page has no protocol it can run
 * @returns {{total: Object, parts: Array<Object>}} Each { textKey, values }
 */
module.exports = function describePartsFeature(inputs) {

    // A protocol file this page cannot run has no parts to say.
    if (inputs.plan === null) {
        return { total: { textKey: "pacer_protocol_refused", values: {} }, parts: [] };
    }

    function tenth(value) {
        return Math.round(value * 10) / 10;
    }

    return {
        total: { textKey: "pacer_settings_value", values: { minutes: tenth(inputs.plan.totalMs / 60000) } },
        parts: inputs.plan.blocks.map(function said(block) {
            const minutes = tenth((block.endMs - block.startMs) / 60000);
            if (block.kind !== "paced") {
                return { textKey: "pacer_part_rest", values: { minutes: minutes } };
            }
            return {
                textKey: "pacer_part_paced",
                values: {
                    minutes: minutes,
                    pace: tenth(60000 / (block.inMs + block.outMs)),
                    in: tenth(block.inMs / 1000),
                    out: tenth(block.outMs / 1000)
                }
            };
        })
    };
};
