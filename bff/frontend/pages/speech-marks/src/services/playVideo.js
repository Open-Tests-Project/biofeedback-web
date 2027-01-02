"use strict";

const helpers = require("frontend/helpers");
const playFromJob = require("frontend/pages/speech-marks/src/jobs/playFrom");

/**
 * Service: plays the video from a moment of its own time. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.video - The video element
 * @param {number} inputs.seconds - Where to play from
 * @returns {Promise<Object>} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = async function playVideoService(inputs) {
    try {
        await playFromJob({ video: inputs.video, seconds: inputs.seconds });
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_PLAYED");
    }
};
