"use strict";

const bluetooth = require("frontend/drivers/bluetooth");

// Job: asks a connected sensor what it tells about itself.
module.exports = async function readSensorFactsJob(connection) {
    return bluetooth.readFacts(connection);
};
