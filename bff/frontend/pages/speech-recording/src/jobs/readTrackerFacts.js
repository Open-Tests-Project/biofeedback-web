"use strict";

const faceTracker = require("frontend/drivers/faceTracker");

// Job: which face tracker this is.
module.exports = function readTrackerFactsJob() {
    return faceTracker.readFacts();
};
