"use strict";

const loudness = require("frontend/drivers/loudness");

// Job: starts the browser's sound with the program that measures loudness.
module.exports = async function openMeterJob(inputs) {
    return loudness.open({ workletAddress: inputs.workletAddress });
};
