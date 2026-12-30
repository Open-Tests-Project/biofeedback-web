"use strict";

/**
 * Feature: why a sensor could not be connected, from the name of the error
 * the browser gave. Pure.
 * The browser names its errors and writes their sentences in English only;
 * the page says its own sentence for each name it knows.
 * @param {(string|undefined)} errorName - error.name
 * @returns {string} A code: CHOOSER_CLOSED, BLUETOOTH_NOT_ALLOWED,
 *   NOT_A_HEART_RATE_SENSOR, SENSOR_NOT_REACHED
 */
module.exports = function describeSensorFailureFeature(errorName) {
    switch (errorName) {
    // The person closed the browser's list without choosing.
    case "NotFoundError":
        return "CHOOSER_CLOSED";
    // The address is not a secure one, the browser's settings forbid
    // Bluetooth, or the browser has none (then the driver fails on a
    // missing object, which is a TypeError).
    case "SecurityError":
    case "NotAllowedError":
    case "TypeError":
        return "BLUETOOTH_NOT_ALLOWED";
    // The device answered and has no heart-rate service after all.
    case "NotSupportedError":
        return "NOT_A_HEART_RATE_SENSOR";
    // Out of range, switched off, or held by another program.
    default:
        return "SENSOR_NOT_REACHED";
    }
};
