"use strict";

const helpers = require("frontend/helpers");
const listenForPauseJob = require("frontend/pages/speech-marks/src/jobs/listenForPause");

/**
 * Service: tells the page whenever its video stops playing. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.video - The video element
 * @param {Function} inputs.onPaused
 * @returns {Object} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = function watchPauseService(inputs) {
    try {
        listenForPauseJob({ video: inputs.video, onPaused: inputs.onPaused });
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "PAUSE_NOT_WATCHED");
    }
};
