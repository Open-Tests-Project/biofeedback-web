"use strict";

const player = require("frontend/drivers/player");

// Job: stops a video and shows the picture of one moment of it.
module.exports = function showPlayerAtJob(inputs) {
    return player.showAt({ video: inputs.video, seconds: inputs.seconds });
};
