"use strict";

/**
 * Feature: the log of a paced breathing as a text to save: one JSON object
 * on each line, the first saying what the file is. Pure.
 *
 * Packets are written as they came (their bytes in hexadecimal) with the
 * time they arrived, and nothing worked out from them. The pacer is
 * written as it was set ("pacer-started") and as it was shown: one line
 * for each breath in and each breath out, with the time of the frame that
 * first showed it. Times ("t") are milliseconds since the page was opened;
 * "openedAt" in the first line says when that was.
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
        format: "open-tests/biofeedback-paced-breathing-log",
        formatVersion: 1,
        openedAt: inputs.openedAt,
        userAgent: inputs.userAgent,
        appVersion: inputs.appVersion
    };
    return [first].concat(inputs.entries).map(function line(entry) {
        return JSON.stringify(entry);
    }).join("\n") + "\n";
};
