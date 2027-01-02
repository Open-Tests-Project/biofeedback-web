"use strict";

const player = require("frontend/drivers/player");

// Job: tells whenever a video stops playing.
module.exports = function listenForPauseJob(inputs) {
    return player.onPaused({ video: inputs.video, onPaused: inputs.onPaused });
};
