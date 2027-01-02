"use strict";

const player = require("frontend/drivers/player");

// Job: tells whenever a video's own time has changed.
module.exports = function watchPlayerJob(inputs) {
    return player.watchTime({ video: inputs.video, onTime: inputs.onTime });
};
