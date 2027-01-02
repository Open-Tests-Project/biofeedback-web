"use strict";

const player = require("frontend/drivers/player");

// Job: plays a video from a moment of its own time.
module.exports = async function playFromJob(inputs) {
    return player.playFrom({ video: inputs.video, seconds: inputs.seconds });
};
