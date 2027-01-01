"use strict";

const media = require("frontend/drivers/media");

// Job: asks the browser for a camera and a microphone.
module.exports = async function openMediaJob(inputs) {
    return media.open({ video: inputs.video, audio: inputs.audio });
};
