"use strict";

const helpers = require("frontend/helpers");
const stopWatchingPlayerJob = require("frontend/pages/speech-marks/src/jobs/stopWatchingPlayer");
const unloadPlayerJob = require("frontend/pages/speech-marks/src/jobs/unloadPlayer");

/**
 * Service: takes a video out of the page. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.video - The video element
 * @param {string} inputs.address - As openVideo gave it
 * @param {Object} inputs.watching - As openVideo gave it
 * @returns {Object} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = function closeVideoService(inputs) {
    try {
        stopWatchingPlayerJob(inputs.watching);
        unloadPlayerJob({ video: inputs.video, address: inputs.address });
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_CLOSED");
    }
};
