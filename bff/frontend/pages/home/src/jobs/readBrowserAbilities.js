"use strict";

const browser = require("frontend/drivers/browser");

// Job: asks the browser what it can do here. One question, no judgement.
module.exports = async function readBrowserAbilitiesJob() {
    return browser.readAbilities();
};
