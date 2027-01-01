"use strict";

const faceTracker = require("frontend/drivers/faceTracker");

// Job: starts a face tracker.
module.exports = async function openTrackerJob(inputs) {
    return faceTracker.open({
        loaderAddress: inputs.loaderAddress,
        binaryAddress: inputs.binaryAddress,
        model: inputs.model,
        minFaceDetectionConfidence: inputs.minFaceDetectionConfidence,
        minFacePresenceConfidence: inputs.minFacePresenceConfidence,
        minTrackingConfidence: inputs.minTrackingConfidence
    });
};
