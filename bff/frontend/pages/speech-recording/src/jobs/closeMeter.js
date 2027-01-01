"use strict";

const loudness = require("frontend/drivers/loudness");

// Job: stops measuring the sound.
module.exports = async function closeMeterJob(meter) {
    return loudness.close(meter);
};
