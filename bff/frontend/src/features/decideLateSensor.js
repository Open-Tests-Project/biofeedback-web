"use strict";

/**
 * Feature: what to do with a sensor that answered after the person had
 * given up waiting for it. Pure.
 *
 * It is let go, so that no sensor stays connected behind the person's
 * back. Unless the person has meanwhile started again with the very same
 * sensor: a browser has one connection to a sensor, so letting go would
 * end the new attempt too. Then only the late answer is dropped.
 *
 * @param {Object} inputs
 * @param {string} inputs.state - The state of the connection now
 * @param {boolean} inputs.sameDevice - Whether the page is now with the sensor that answered late
 * @returns {string} "let-go" or "keep-connected"
 */
module.exports = function decideLateSensorFeature(inputs) {
    const busy = inputs.state === "connecting" || inputs.state === "connected";
    return busy && inputs.sameDevice === true ? "keep-connected" : "let-go";
};
