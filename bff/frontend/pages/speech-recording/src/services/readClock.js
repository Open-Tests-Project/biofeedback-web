"use strict";

const helpers = require("frontend/helpers");
const readMeterClockJob = require("frontend/pages/speech-recording/src/jobs/readMeterClock");

/**
 * Service: what ties the sound's count of samples to the page's clock,
 * now. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.meter
 * @returns {Object} { ok: true, data } as the loudness driver reads it, or
 *   { ok: false, message, errors }
 */
module.exports = function readClockService(inputs) {
    try {
        return { ok: true, data: readMeterClockJob(inputs.meter) };
    } catch (error) {
        return helpers.errorToResult(error, "CLOCK_NOT_READ");
    }
};
