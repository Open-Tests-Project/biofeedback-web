"use strict";

const media = require("frontend/drivers/media");

// Job: asks to be told when a camera or a microphone stops by itself.
module.exports = function listenForLossJob(inputs) {
    return media.onLost({ stream: inputs.stream, onLost: inputs.onLost });
};
