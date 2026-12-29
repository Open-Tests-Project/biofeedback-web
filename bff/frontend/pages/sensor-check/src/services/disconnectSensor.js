"use strict";

const helpers = require("frontend/helpers");
const closeSensorJob = require("frontend/pages/sensor-check/src/jobs/closeSensor");

/**
 * Service: ends a connection because the person asked. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.connection
 * @returns {Promise<Object>} { ok: true, data } or { ok: false, message, errors }
 */
module.exports = async function disconnectSensorService(inputs) {
    try {
        await closeSensorJob(inputs.connection);
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "SENSOR_NOT_CLOSED");
    }
};
