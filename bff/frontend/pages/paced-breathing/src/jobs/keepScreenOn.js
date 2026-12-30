"use strict";

const screen = require("frontend/drivers/screen");

// Job: asks the browser to keep the screen on, and gives the hold.
module.exports = async function keepScreenOnJob() {
    return screen.keepOn();
};
