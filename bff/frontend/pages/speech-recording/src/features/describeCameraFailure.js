"use strict";

/**
 * Feature: why the camera and the microphone could not be started, from
 * the name of the error the browser gave. Pure.
 * The browser names its errors and writes their sentences in English only;
 * the page says its own sentence for each name it knows.
 * @param {(string|undefined)} errorName - error.name
 * @returns {string} A code: CAMERA_NOT_ALLOWED, CAMERA_NOT_FOUND,
 *   CAMERA_IN_USE, CAMERA_NOT_STARTED
 */
module.exports = function describeCameraFailureFeature(errorName) {
    switch (errorName) {
    // The person said no, now or earlier, or the address is not a secure one.
    case "NotAllowedError":
    case "SecurityError":
        return "CAMERA_NOT_ALLOWED";
    // The computer has no camera or no microphone, or none that can do
    // what was asked.
    case "NotFoundError":
    case "OverconstrainedError":
        return "CAMERA_NOT_FOUND";
    // Another program holds it, or the system would not start it.
    case "NotReadableError":
    case "AbortError":
        return "CAMERA_IN_USE";
    default:
        return "CAMERA_NOT_STARTED";
    }
};
