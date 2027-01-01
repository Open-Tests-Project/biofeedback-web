"use strict";

const helpers = require("frontend/helpers");
const watchPicturesJob = require("frontend/pages/speech-recording/src/jobs/watchPictures");

/**
 * Service: asks to be told of every picture the camera shows. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.element - The video element that shows the camera
 * @param {Function} inputs.onPicture - Called for every picture
 * @returns {Object} { ok: true, data: { watching } } or { ok: false, message, errors }
 */
module.exports = function watchPicturesService(inputs) {
    try {
        return { ok: true, data: { watching: watchPicturesJob({ video: inputs.element, onPicture: inputs.onPicture }) } };
    } catch (error) {
        return helpers.errorToResult(error, "CAMERA_NOT_STARTED");
    }
};
