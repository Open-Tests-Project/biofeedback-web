"use strict";

const loudness = require("frontend/drivers/loudness");

// Job: measures a microphone window by window.
module.exports = async function listenToMeterJob(inputs) {
    return loudness.listen({ meter: inputs.meter, stream: inputs.stream, windowSamples: inputs.windowSamples, onWindow: inputs.onWindow });
};
