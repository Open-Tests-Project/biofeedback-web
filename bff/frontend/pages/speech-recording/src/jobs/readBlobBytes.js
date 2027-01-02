"use strict";

const recorder = require("frontend/drivers/recorder");

// Job: the bytes of a file the page holds.
module.exports = async function readBlobBytesJob(blob) {
    return recorder.bytesOf(blob);
};
