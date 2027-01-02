"use strict";

const file = require("frontend/drivers/file");

// Job: a file the person chose, as its name and its bytes.
module.exports = async function readFileBytesJob(chosen) {
    return file.readBytes(chosen);
};
