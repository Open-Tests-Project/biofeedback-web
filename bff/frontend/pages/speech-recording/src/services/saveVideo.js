"use strict";

const helpers = require("frontend/helpers");
const saveBlobJob = require("frontend/src/jobs/saveBlob");

/**
 * Service: hands the video of a recording to the person as a file. Never
 * throws.
 * @param {Object} inputs
 * @param {string} inputs.name - The file's name, as endVideo gave it
 * @param {Blob} inputs.blob - The file
 * @returns {Object} { ok: true, data: { name } } or { ok: false, message, errors }
 */
module.exports = function saveVideoService(inputs) {
    try {
        saveBlobJob({ name: inputs.name, blob: inputs.blob });
        return { ok: true, data: { name: inputs.name } };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_SAVED");
    }
};
