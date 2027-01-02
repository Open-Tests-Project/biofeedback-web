"use strict";

/**
 * Feature: what the page says about the camera, the microphone and the
 * recording, and what can be pressed. Pure.
 * @param {Object} inputs
 * @param {string} inputs.state - idle, starting, ready, recording, lost or failed
 * @param {(string|null)} inputs.failure - The code of the failure, when failed
 * @param {boolean} inputs.browserReady - Whether this browser can record here
 * @param {boolean} inputs.hasPhrase - Whether a phrase is typed that can be kept
 * @param {boolean} inputs.hasLog - Whether anything happened that a log would hold
 * @param {boolean} inputs.finishing - Whether a video is still being put
 *   together after its recording ended
 * @returns {{state: string, textKey: string, values: Object, canTurnOn: boolean,
 *   canTurnOff: boolean, canStart: boolean, canStop: boolean, canType: boolean,
 *   canSave: boolean}}
 */
module.exports = function describeStateFeature(inputs) {

    const failures = {
        CAMERA_NOT_ALLOWED: "speech_failed_not_allowed",
        CAMERA_NOT_FOUND: "speech_failed_not_found",
        CAMERA_IN_USE: "speech_failed_in_use",
        CAMERA_NOT_STARTED: "speech_failed_not_started",
        TRACKER_NOT_STARTED: "speech_failed_tracker",
        METER_NOT_STARTED: "speech_failed_meter",
        TRACKER_FAILED: "speech_failed_tracking"
    };

    let said;
    switch (inputs.state) {
    case "starting":
        said = { state: "waiting", textKey: "speech_state_starting", values: {} };
        break;
    case "ready":
        said = { state: "ok", textKey: "speech_state_ready", values: {} };
        break;
    case "recording":
        said = { state: "ok", textKey: "speech_state_recording", values: {} };
        break;
    case "lost":
        said = { state: "error", textKey: "speech_state_lost", values: {} };
        break;
    case "failed":
        said = {
            state: "error",
            textKey: Object.hasOwn(failures, inputs.failure) ? failures[inputs.failure] : "speech_failed_not_started",
            values: {}
        };
        break;
    default:
        said = { state: "waiting", textKey: "speech_state_idle", values: {} };
    }

    //=====================
    // One thing at a time. While the browser is asking the person, nothing
    // can be pressed: the answer is given in the browser's own window. A
    // recording is stopped before the camera is turned off, so that the
    // log always says how it ended; and the phrase is the recording's, so
    // it is not changed while one runs, and neither is whether its video
    // is kept (canType says both). A log is not saved while a video is
    // being put together: the line that names the video's file is not
    // written yet.
    //======================
    const on = inputs.state === "ready" || inputs.state === "recording";
    said.canTurnOn = inputs.browserReady === true && !on && inputs.state !== "starting";
    said.canTurnOff = on;
    said.canStart = inputs.state === "ready" && inputs.hasPhrase === true;
    said.canStop = inputs.state === "recording";
    said.canType = inputs.state !== "recording";
    said.canSave = inputs.hasLog === true && inputs.finishing !== true;
    return said;
};
