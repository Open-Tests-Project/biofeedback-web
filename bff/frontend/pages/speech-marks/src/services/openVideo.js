"use strict";

const helpers = require("frontend/helpers");
const fingerprintBytesJob = require("frontend/pages/speech-marks/src/jobs/fingerprintBytes");
const loadPlayerJob = require("frontend/pages/speech-marks/src/jobs/loadPlayer");
const readFileBytesJob = require("frontend/pages/speech-marks/src/jobs/readFileBytes");
const watchPlayerJob = require("frontend/pages/speech-marks/src/jobs/watchPlayer");

/**
 * Service: opens the video of a recording in the page's video element.
 * Never throws. The file is read in the browser and goes nowhere.
 * Where the log names the SHA-256 of the video's bytes, a file with
 * other bytes is refused: marks put by the sound of another recording
 * would be wrong ones, and nothing would show it. Where the log does not
 * name it (the page was closed before the video was put together), the
 * file is taken as the person says.
 * @param {Object} inputs
 * @param {File} inputs.file - What the person chose
 * @param {Object} inputs.video - The video element
 * @param {(string|null)} inputs.sha256 - What the log names, or null
 * @param {Function} inputs.onTime - Called with { seconds } whenever the
 *   video's own time has changed
 * @returns {Promise<Object>} { ok: true, data: { name, address, duration,
 *   watching } } or { ok: false, message, errors } with VIDEO_OF_ANOTHER
 *   or VIDEO_NOT_READ
 */
module.exports = async function openVideoService(inputs) {
    try {
        const read = await readFileBytesJob(inputs.file);
        if (inputs.sha256 !== null && await fingerprintBytesJob(read.bytes) !== inputs.sha256) {
            return { ok: false, message: "VIDEO_OF_ANOTHER", errors: [] };
        }
        const loaded = await loadPlayerJob({ video: inputs.video, file: inputs.file });
        return {
            ok: true,
            data: {
                name: read.name,
                address: loaded.address,
                duration: loaded.duration,
                watching: watchPlayerJob({ video: inputs.video, onTime: inputs.onTime })
            }
        };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_READ");
    }
};
