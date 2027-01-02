"use strict";

const helpers = require("frontend/helpers");
const videoFileName = require("frontend/pages/speech-recording/src/features/videoFileName");
const markBytesJob = require("frontend/pages/speech-recording/src/jobs/markBytes");
const readBlobBytesJob = require("frontend/pages/speech-recording/src/jobs/readBlobBytes");
const stopRecorderJob = require("frontend/pages/speech-recording/src/jobs/stopRecorder");

/**
 * Service: ends the keeping of a recording's video and sound and gives
 * the file, with its name and the SHA-256 of its bytes, by which the log
 * names it. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.recording - As startVideo gave it
 * @param {string} inputs.openedAt - When the page was opened, ISO 8601
 * @param {number} inputs.number - Which recording of the page
 * @returns {Promise<Object>} { ok: true, data: { blob, name, bytes, sha256,
 *   mimeType, videoBitsPerSecond, audioBitsPerSecond } } or
 *   { ok: false, message, errors } with VIDEO_NOT_KEPT; a file of no
 *   bytes is not kept either
 */
module.exports = async function endVideoService(inputs) {
    try {
        const made = await stopRecorderJob(inputs.recording);
        if (made.blob.size === 0) {
            return { ok: false, message: "VIDEO_NOT_KEPT", errors: [] };
        }
        return {
            ok: true,
            data: {
                blob: made.blob,
                name: videoFileName({ openedAt: inputs.openedAt, number: inputs.number, mimeType: made.mimeType }),
                bytes: made.blob.size,
                sha256: await markBytesJob(await readBlobBytesJob(made.blob)),
                mimeType: made.mimeType,
                videoBitsPerSecond: made.videoBitsPerSecond,
                audioBitsPerSecond: made.audioBitsPerSecond
            }
        };
    } catch (error) {
        return helpers.errorToResult(error, "VIDEO_NOT_KEPT");
    }
};
