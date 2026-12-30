"use strict";

const bluetooth = require("frontend/drivers/bluetooth");

// Job: connects to a chosen sensor and has its packets passed on.
module.exports = async function openSensorJob(inputs) {
    return bluetooth.openHeartRate({ device: inputs.device, onPacket: inputs.onPacket, onDisconnected: inputs.onDisconnected });
};
