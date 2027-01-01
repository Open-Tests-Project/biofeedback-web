"use strict";

const video = require("frontend/drivers/video");

// Job: asks to be told of every picture a video element shows.
module.exports = function watchPicturesJob(inputs) {
    return video.watch({ video: inputs.video, onPicture: inputs.onPicture });
};
