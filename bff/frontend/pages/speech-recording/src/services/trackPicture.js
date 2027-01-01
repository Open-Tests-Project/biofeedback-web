"use strict";

const helpers = require("frontend/helpers");
const trackPictureJob = require("frontend/pages/speech-recording/src/jobs/trackPicture");

/**
 * Service: the face in the picture the camera shows now. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.tracker
 * @param {Object} inputs.element - The video element that shows the camera
 * @param {number} inputs.atMs - The time of the picture, later at every call
 * @returns {Object} { ok: true, data: { landmarks, matrix } } or
 *   { ok: false, message, errors }
 */
module.exports = function trackPictureService(inputs) {
    try {
        return { ok: true, data: trackPictureJob({ tracker: inputs.tracker, video: inputs.element, atMs: inputs.atMs }) };
    } catch (error) {
        return helpers.errorToResult(error, "TRACKER_FAILED");
    }
};
