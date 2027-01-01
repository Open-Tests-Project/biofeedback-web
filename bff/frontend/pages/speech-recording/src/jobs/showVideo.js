"use strict";

const video = require("frontend/drivers/video");

// Job: shows what a camera sees in a video element of the page.
module.exports = async function showVideoJob(inputs) {
    return video.show({ video: inputs.video, stream: inputs.stream });
};
