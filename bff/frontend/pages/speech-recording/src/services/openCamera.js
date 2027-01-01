"use strict";

const helpers = require("frontend/helpers");
const describeCameraFailure = require("frontend/pages/speech-recording/src/features/describeCameraFailure");
const openMediaJob = require("frontend/pages/speech-recording/src/jobs/openMedia");
const readMediaFactsJob = require("frontend/pages/speech-recording/src/jobs/readMediaFacts");
const listenForLossJob = require("frontend/pages/speech-recording/src/jobs/listenForLoss");
const showVideoJob = require("frontend/pages/speech-recording/src/jobs/showVideo");
const closeMediaJob = require("frontend/pages/speech-recording/src/jobs/closeMedia");

/**
 * Service: turns the camera and the microphone on and shows the camera in
 * the page. Never throws. A camera that was given and then could not be
 * shown is given back: half a start is none.
 * @param {Object} inputs
 * @param {Object} inputs.video - What is asked of the camera
 * @param {Object} inputs.audio - What is asked of the microphone
 * @param {Object} inputs.element - The video element that shows the camera
 * @param {Function} inputs.onLost - Called once when either stops by itself
 * @returns {Promise<Object>} { ok: true, data: { stream, facts } } or
 *   { ok: false, message, errors } with a code of describeCameraFailure
 */
module.exports = async function openCameraService(inputs) {
    let stream = null;
    try {
        stream = await openMediaJob({ video: inputs.video, audio: inputs.audio });
        listenForLossJob({ stream: stream, onLost: inputs.onLost });
        await showVideoJob({ video: inputs.element, stream: stream });
        return { ok: true, data: { stream: stream, facts: readMediaFactsJob(stream) } };
    } catch (error) {
        const failure = describeCameraFailure(error === null || typeof error !== "object" ? undefined : error.name);
        try {
            if (stream !== null) {
                closeMediaJob(stream);
            }
        } catch (closing) {
            // It could not be started and cannot be given back either:
            // there is nothing more to do with it.
        }
        return helpers.errorToResult(error, failure);
    }
};
