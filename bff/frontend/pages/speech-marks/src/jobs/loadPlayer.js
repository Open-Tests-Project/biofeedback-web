"use strict";

const player = require("frontend/drivers/player");

// Job: puts a video file into a video element of the page.
module.exports = async function loadPlayerJob(inputs) {
    return player.load({ video: inputs.video, file: inputs.file });
};
