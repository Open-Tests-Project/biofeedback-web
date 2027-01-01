"use strict";

const video = require("frontend/drivers/video");

// Job: takes the camera out of a video element.
module.exports = function hideVideoJob(element) {
    return video.hide(element);
};
