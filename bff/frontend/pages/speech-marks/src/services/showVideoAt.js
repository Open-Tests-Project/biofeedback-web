"use strict";

const helpers = require("frontend/helpers");
const showPlayerAtJob = require("frontend/pages/speech-marks/src/jobs/showPlayerAt");

/**
 * Service: stops the video and shows the picture of one moment of it.
 * Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.video - The video element
 * @param {number} inputs.seconds - The moment, in the video's own time
 * @returns {Object} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = function showVideoAtService(inputs) {
    try {
        showPlayerAtJob({ video: inputs.video, seconds: inputs.seconds });
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_SHOWN");
    }
};
