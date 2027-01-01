"use strict";

/**
 * Feature: the log of the page as a text to save: one JSON object on each
 * line, the first saying what the file is. Pure.
 *
 * It holds numbers and the phrase, and no picture and no sound. A picture
 * is written as the points the tracker found in it, as they came, with
 * every time the browser told of it; a window of sound as its loudness
 * and the count of its first sample. Nothing is worked out from them:
 * where a repetition begins and ends, how far the lips were apart and how
 * the two clocks are held together are rules still to be written, and the
 * file can be read again by each of them. Times ("t") are milliseconds
 * since the page was opened; "openedAt" in the first line says when that
 * was.
 *
 * @param {Object} inputs
 * @param {string} inputs.openedAt - When the page was opened, ISO 8601
 * @param {string} inputs.userAgent - The browser, as it names itself
 * @param {string} inputs.appVersion - The version of the pages
 * @param {Array<Object>} inputs.entries - What happened, in order
 * @returns {string}
 */
module.exports = function buildLogFeature(inputs) {
    const first = {
        format: "open-tests/biofeedback-speech-recording-log",
        formatVersion: 1,
        openedAt: inputs.openedAt,
        userAgent: inputs.userAgent,
        appVersion: inputs.appVersion
    };
    return [first].concat(inputs.entries).map(function line(entry) {
        return JSON.stringify(entry);
    }).join("\n") + "\n";
};
