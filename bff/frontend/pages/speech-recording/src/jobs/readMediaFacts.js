"use strict";

const media = require("frontend/drivers/media");

// Job: what the browser says it gives of a camera and a microphone.
module.exports = function readMediaFactsJob(stream) {
    return media.readFacts(stream);
};
