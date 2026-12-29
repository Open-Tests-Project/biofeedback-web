"use strict";

const bluetooth = require("frontend/drivers/bluetooth");

// Job: stops listening to a connection, and leaves the sensor connected.
module.exports = function forgetSensorJob(connection) {
    return bluetooth.forget(connection);
};
