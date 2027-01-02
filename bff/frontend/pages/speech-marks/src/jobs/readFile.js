"use strict";

const file = require("frontend/drivers/file");

// Job: a file the person chose, as its name, its bytes and its text.
module.exports = async function readFileJob(chosen) {
    return file.read(chosen);
};
