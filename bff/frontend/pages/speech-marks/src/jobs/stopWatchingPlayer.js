"use strict";

const player = require("frontend/drivers/player");

// Job: stops telling of a video's time.
module.exports = function stopWatchingPlayerJob(watching) {
    return player.stopWatchingTime(watching);
};
