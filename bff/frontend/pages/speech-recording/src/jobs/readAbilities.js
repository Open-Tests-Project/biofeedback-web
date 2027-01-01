"use strict";

const browser = require("frontend/drivers/browser");

// Job: asks the browser whether it can record here. One question, no judgement.
module.exports = async function readAbilitiesJob() {
    return browser.readRecordingAbilities();
};
