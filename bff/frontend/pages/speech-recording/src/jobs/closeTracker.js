"use strict";

const faceTracker = require("frontend/drivers/faceTracker");

// Job: ends a face tracker.
module.exports = function closeTrackerJob(tracker) {
    return faceTracker.close(tracker);
};
