"use strict";

const stopWatchingJob = require("frontend/pages/speech-recording/src/jobs/stopWatching");
const closeMeterJob = require("frontend/pages/speech-recording/src/jobs/closeMeter");
const closeTrackerJob = require("frontend/pages/speech-recording/src/jobs/closeTracker");
const hideVideoJob = require("frontend/pages/speech-recording/src/jobs/hideVideo");
const closeMediaJob = require("frontend/pages/speech-recording/src/jobs/closeMedia");

/**
 * Service: turns off whatever is on: the telling of pictures, the measure
 * of the sound, the face tracker, and the camera and the microphone
 * themselves. Never throws.
 * Each is turned off whatever happened to the one before: a tracker that
 * will not end must not leave the camera on.
 * @param {Object} inputs - Each member is null when that part was never started
 * @param {(Object|null)} inputs.watching
 * @param {(Object|null)} inputs.meter
 * @param {(Object|null)} inputs.tracker
 * @param {(Object|null)} inputs.stream
 * @param {Object} inputs.element - The video element that shows the camera
 * @returns {Promise<Object>} { ok: true, data: {} } or { ok: false, message, errors }
 */
module.exports = async function turnOffService(inputs) {
    const steps = [
        [inputs.watching, stopWatchingJob],
        [inputs.meter, closeMeterJob],
        [inputs.tracker, closeTrackerJob],
        [inputs.stream === null ? null : inputs.element, hideVideoJob],
        [inputs.stream, closeMediaJob]
    ];
    let failed = false;
    for (const step of steps) {
        try {
            if (step[0] !== null) {
                await step[1](step[0]);
            }
        } catch (error) {
            failed = true;
        }
    }
    return failed ? { ok: false, message: "NOT_ALL_TURNED_OFF", errors: [] } : { ok: true, data: {} };
};
