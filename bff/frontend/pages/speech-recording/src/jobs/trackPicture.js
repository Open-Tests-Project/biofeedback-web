"use strict";

const faceTracker = require("frontend/drivers/faceTracker");

// Job: the face in the picture a video element shows now.
module.exports = function trackPictureJob(inputs) {
    return faceTracker.track({ tracker: inputs.tracker, video: inputs.video, atMs: inputs.atMs });
};
