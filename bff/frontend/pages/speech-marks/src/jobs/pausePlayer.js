"use strict";

const player = require("frontend/drivers/player");

// Job: stops a video where it is.
module.exports = function pausePlayerJob(video) {
    return player.pause(video);
};
