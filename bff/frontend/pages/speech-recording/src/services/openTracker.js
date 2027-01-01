"use strict";

const helpers = require("frontend/helpers");
const readBytesJob = require("frontend/pages/speech-recording/src/jobs/readBytes");
const markBytesJob = require("frontend/pages/speech-recording/src/jobs/markBytes");
const openTrackerJob = require("frontend/pages/speech-recording/src/jobs/openTracker");
const readTrackerFactsJob = require("frontend/pages/speech-recording/src/jobs/readTrackerFacts");

/**
 * Service: starts the face tracker. Never throws.
 * The model is read by the page and handed to the tracker as bytes, so
 * that the mark of exactly the bytes the tracker works with (their
 * SHA-256) can be written in the log: two recordings made with two models
 * are not compared without knowing it.
 * @param {Object} inputs
 * @param {string} inputs.loaderAddress - The tracker's loader
 * @param {string} inputs.binaryAddress - The tracker's WebAssembly
 * @param {string} inputs.modelAddress - The model file
 * @param {number} inputs.minFaceDetectionConfidence
 * @param {number} inputs.minFacePresenceConfidence
 * @param {number} inputs.minTrackingConfidence
 * @returns {Promise<Object>} { ok: true, data: { tracker, facts } }, the
 *   facts being the driver's with modelSHA256, or { ok: false, message, errors }
 */
module.exports = async function openTrackerService(inputs) {
    try {
        const model = await readBytesJob(inputs.modelAddress);
        const modelSHA256 = await markBytesJob(model);
        const tracker = await openTrackerJob({
            loaderAddress: inputs.loaderAddress,
            binaryAddress: inputs.binaryAddress,
            model: model,
            minFaceDetectionConfidence: inputs.minFaceDetectionConfidence,
            minFacePresenceConfidence: inputs.minFacePresenceConfidence,
            minTrackingConfidence: inputs.minTrackingConfidence
        });
        return { ok: true, data: { tracker: tracker, facts: Object.assign({}, readTrackerFactsJob(), { modelSHA256: modelSHA256 }) } };
    } catch (error) {
        return helpers.errorToResult(error, "TRACKER_NOT_STARTED");
    }
};
