"use strict";

const helpers = require("frontend/helpers");
const closeSensorJob = require("frontend/pages/sensor-check/src/jobs/closeSensor");
const forgetSensorJob = require("frontend/pages/sensor-check/src/jobs/forgetSensor");
const decideLateSensor = require("frontend/pages/sensor-check/src/features/decideLateSensor");

/**
 * Service: drops a connection that was made after the person had given up
 * waiting for it. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.connection - The connection that came late
 * @param {string} inputs.state - The state of the page's connection now
 * @param {boolean} inputs.sameDevice - Whether the page is now with the same sensor
 * @returns {Promise<Object>} { ok: true, data: { did } } or { ok: false, message, errors }
 */
module.exports = async function dropLateSensorService(inputs) {
    try {
        const did = decideLateSensor({ state: inputs.state, sameDevice: inputs.sameDevice });
        if (did === "let-go") {
            await closeSensorJob(inputs.connection);
        } else {
            forgetSensorJob(inputs.connection);
        }
        return { ok: true, data: { did: did } };
    } catch (error) {
        return helpers.errorToResult(error, "SENSOR_NOT_CLOSED");
    }
};
