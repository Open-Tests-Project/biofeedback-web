"use strict";

const helpers = require("frontend/helpers");
const pausePlayerJob = require("frontend/pages/speech-marks/src/jobs/pausePlayer");

/**
 * Service: stops the video where it is. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.video - The video element
 * @returns {Object} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = function pauseVideoService(inputs) {
    try {
        pausePlayerJob(inputs.video);
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_PAUSED");
    }
};
