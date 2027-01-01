"use strict";

const video = require("frontend/drivers/video");

// Job: stops being told of pictures.
module.exports = function stopWatchingJob(watching) {
    return video.stopWatching(watching);
};
