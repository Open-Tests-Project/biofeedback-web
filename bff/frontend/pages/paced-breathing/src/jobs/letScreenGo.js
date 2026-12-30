"use strict";

const screen = require("frontend/drivers/screen");

// Job: gives a hold on the screen back.
module.exports = async function letScreenGoJob(hold) {
    return screen.letGo(hold);
};
