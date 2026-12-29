"use strict";

const bluetooth = require("frontend/drivers/bluetooth");

// Job: ends a connection because the person asked.
module.exports = async function closeSensorJob(connection) {
    return bluetooth.close(connection);
};
