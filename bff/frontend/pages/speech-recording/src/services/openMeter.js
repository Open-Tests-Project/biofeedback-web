"use strict";

const helpers = require("frontend/helpers");
const windowSamples = require("frontend/pages/speech-recording/src/features/windowSamples");
const openMeterJob = require("frontend/pages/speech-recording/src/jobs/openMeter");
const listenToMeterJob = require("frontend/pages/speech-recording/src/jobs/listenToMeter");
const closeMeterJob = require("frontend/pages/speech-recording/src/jobs/closeMeter");

/**
 * Service: starts measuring how loud the microphone is. Never throws. A
 * meter that was started and then could not listen is stopped again.
 * @param {Object} inputs
 * @param {Object} inputs.stream - The camera and the microphone
 * @param {string} inputs.workletAddress - The program of the audio thread
 * @param {number} inputs.windowsASecond - How many windows a second
 * @param {Function} inputs.onWindow - Called for every window
 * @returns {Promise<Object>} { ok: true, data: { meter, facts } }, the facts
 *   being { sampleRate, windowSamples }, or { ok: false, message, errors }
 */
module.exports = async function openMeterService(inputs) {
    let meter = null;
    try {
        meter = await openMeterJob({ workletAddress: inputs.workletAddress });
        const samples = windowSamples({ sampleRate: meter.sampleRate, windowsASecond: inputs.windowsASecond });
        await listenToMeterJob({ meter: meter, stream: inputs.stream, windowSamples: samples, onWindow: inputs.onWindow });
        return { ok: true, data: { meter: meter, facts: { sampleRate: meter.sampleRate, windowSamples: samples } } };
    } catch (error) {
        try {
            if (meter !== null) {
                await closeMeterJob(meter);
            }
        } catch (closing) {
            // It could not listen and cannot be stopped either: there is
            // nothing more to do with it.
        }
        return helpers.errorToResult(error, "METER_NOT_STARTED");
    }
};
