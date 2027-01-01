"use strict";

/**
 * Feature: what the page says of the session file when the breathing is
 * over, and whether it can be saved.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.built - As buildSession gives it, or null before there is anything to build
 * @returns {Object} { textKey, values, canSave }
 */
module.exports = function describeSessionFileFeature(inputs) {
    const built = inputs.built;
    if (built === null || built.reason === "no-entry") {
        return { textKey: "pacer_session_file_none", values: {}, canSave: false };
    }
    if (built.ok !== true) {
        return { textKey: "pacer_session_file_refused", values: {}, canSave: false };
    }
    return {
        textKey: "pacer_session_file_ready",
        values: { participant: built.session.participant, number: built.session.sessionNumber },
        canSave: true
    };
};
