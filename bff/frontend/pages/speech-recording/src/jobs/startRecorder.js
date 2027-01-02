"use strict";

const recorder = require("frontend/drivers/recorder");

// Job: starts to record a stream into a file.
module.exports = function startRecorderJob(inputs) {
    return recorder.start({ stream: inputs.stream, mimeType: inputs.mimeType, onRunning: inputs.onRunning });
};
