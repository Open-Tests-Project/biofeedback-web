"use strict";

const helpers = require("frontend/helpers");
const pickRecorderTypeJob = require("frontend/pages/speech-recording/src/jobs/pickRecorderType");
const startRecorderJob = require("frontend/pages/speech-recording/src/jobs/startRecorder");

/**
 * Service: starts to keep the video and the sound of a recording, in the
 * first of the kinds of file named that this browser can write. Never
 * throws.
 * @param {Object} inputs
 * @param {Object} inputs.stream - The camera and the microphone
 * @param {Array<string>} inputs.types - Kinds of file, the most wanted first
 * @param {Function} inputs.onRunning - Called with { at } when the browser
 *   says the recorder runs
 * @returns {Object} { ok: true, data: { recording, mimeType } }, the
 *   recording with calledAt, the moment it was asked for; or
 *   { ok: false, message, errors } with VIDEO_NOT_WRITTEN_HERE when the
 *   browser can write none of the kinds, VIDEO_NOT_STARTED otherwise
 */
module.exports = function startVideoService(inputs) {
    try {
        const mimeType = pickRecorderTypeJob(inputs.types);
        if (mimeType === null) {
            return { ok: false, message: "VIDEO_NOT_WRITTEN_HERE", errors: [] };
        }
        return { ok: true, data: { recording: startRecorderJob({ stream: inputs.stream, mimeType: mimeType, onRunning: inputs.onRunning }), mimeType: mimeType } };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_STARTED");
    }
};
