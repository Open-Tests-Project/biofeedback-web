"use strict";

const bluetooth = require("frontend/drivers/bluetooth");

// Job: lets the person choose a heart-rate sensor. One question to the browser.
module.exports = async function requestSensorJob() {
    return bluetooth.requestHeartRateSensor();
};
