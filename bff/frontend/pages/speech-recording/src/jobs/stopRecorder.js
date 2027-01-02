"use strict";

const recorder = require("frontend/drivers/recorder");

// Job: ends a recording and gives its file.
module.exports = async function stopRecorderJob(recording) {
    return recorder.stop(recording);
};
