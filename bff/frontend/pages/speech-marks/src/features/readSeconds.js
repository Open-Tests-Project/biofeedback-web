"use strict";

/**
 * Feature: what a person typed as a time, in seconds from the start of
 * the recording, as a time on the log's clock. Pure.
 * @param {string} written - What the field holds
 * @param {number} fromMs - The start of the recording on the log's clock
 * @returns {Object} { ok: true, ms } or { ok: false } when it is no number
 */
module.exports = function readSecondsFeature(written, fromMs) {
    const seconds = Number(written);
    if (written.trim() === "" || !Number.isFinite(seconds)) {
        return { ok: false };
    }
    return { ok: true, ms: fromMs + seconds * 1000 };
};
