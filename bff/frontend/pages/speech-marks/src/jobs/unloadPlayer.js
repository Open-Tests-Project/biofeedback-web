"use strict";

const player = require("frontend/drivers/player");

// Job: takes a video file out of its element.
module.exports = function unloadPlayerJob(inputs) {
    return player.unload({ video: inputs.video, address: inputs.address });
};
