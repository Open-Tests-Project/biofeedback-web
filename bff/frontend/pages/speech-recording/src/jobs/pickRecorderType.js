"use strict";

const recorder = require("frontend/drivers/recorder");

// Job: which of the kinds of file named this browser can record.
module.exports = function pickRecorderTypeJob(types) {
    return recorder.pickType(types);
};
