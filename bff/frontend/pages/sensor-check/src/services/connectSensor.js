"use strict";

const helpers = require("frontend/helpers");
const requestSensorJob = require("frontend/pages/sensor-check/src/jobs/requestSensor");
const openSensorJob = require("frontend/pages/sensor-check/src/jobs/openSensor");
const readSensorFactsJob = require("frontend/pages/sensor-check/src/jobs/readSensorFacts");
const describeSensorFailure = require("frontend/pages/sensor-check/src/features/describeSensorFailure");

/**
 * Service: connects a heart-rate sensor. Never throws.
 * Without a device, the person is asked to choose one; with a device (one
 * chosen before, whose connection was lost), that one is connected again
 * and nobody is asked.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.device - A device chosen before, or null
 * @param {Function} inputs.onChosen - Called when a device was chosen
 * @param {Function} inputs.onPacket - Called with every packet
 * @param {Function} inputs.onDisconnected - Called when the connection is lost
 * @returns {Promise<Object>} { ok: true, data: { device, connection, facts } }
 *   or { ok: false, message, errors }
 */
module.exports = async function connectSensorService(inputs) {
    try {
        const device = inputs.device === null ? await requestSensorJob() : inputs.device;
        inputs.onChosen(device);
        const connection = await openSensorJob({ device: device, onPacket: inputs.onPacket, onDisconnected: inputs.onDisconnected });
        const facts = await readSensorFactsJob(connection);
        return { ok: true, data: { device: device, connection: connection, facts: facts } };
    } catch (error) {
        return helpers.errorToResult(error, describeSensorFailure(error && error.name));
    }
};
