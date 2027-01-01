"use strict";

const media = require("frontend/drivers/media");

// Job: gives a camera and a microphone back.
module.exports = function closeMediaJob(stream) {
    return media.close(stream);
};
