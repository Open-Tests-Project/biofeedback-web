"use strict";

// Why a file was not opened, as the page says it.
const FAILURES = {
    "not-a-log": "marks_state_not_a_log",
    "version": "marks_state_version",
    "no-recording": "marks_state_no_recording",
    "points": "marks_state_points"
};

/**
 * Feature: what the page says of the file that is open, or of why none
 * is. Pure.
 * @param {Object} inputs
 * @param {string} inputs.state - "none", "open" or "failed"
 * @param {(string|null)} inputs.failure - Why a file was not opened
 * @param {(string|null)} inputs.name - The file's name
 * @param {Array<Object>} inputs.recordings - The recordings of the file,
 *   as parseLog gives them; none while no file is open
 * @param {(Object|null)} inputs.recording - The one that is shown
 * @param {(Object|null)} inputs.lips - Its signal, as lipSignal gives it
 * @returns {Object} { state, options, phrase, length, pictures, notTaken },
 *   each { textKey, values }; state also has "state": waiting, ok or
 *   error, and options is a list, one for each recording of the file
 */
module.exports = function describeLogFeature(inputs) {
    const unknown = { textKey: "marks_unknown", values: {} };
    if (inputs.state !== "open") {
        const failed = inputs.state === "failed";
        const textKey = Object.hasOwn(FAILURES, inputs.failure) ? FAILURES[inputs.failure] : "marks_state_not_read";
        return {
            state: { textKey: failed ? textKey : "marks_state_none", values: {}, state: failed ? "error" : "waiting" },
            options: [],
            phrase: unknown,
            length: unknown,
            pictures: unknown,
            notTaken: unknown
        };
    }
    return {
        state: { textKey: "marks_state_open", values: { name: inputs.name }, state: "ok" },
        options: inputs.recordings.map(function option(recording) {
            return { textKey: "marks_recording_option", values: { number: recording.number, phrase: recording.phrase } };
        }),
        phrase: { textKey: "marks_phrase_value", values: { phrase: inputs.recording.phrase } },
        length: { textKey: "marks_seconds_value", values: { value: Math.round((inputs.recording.endedAt - inputs.recording.startedAt) / 100) / 10 } },
        pictures: { textKey: "marks_count_value", values: { value: inputs.lips.samples.length } },
        notTaken: { textKey: "marks_count_value", values: { value: inputs.lips.withoutFace + inputs.lips.notTaken } }
    };
};
