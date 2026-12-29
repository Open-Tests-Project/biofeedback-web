"use strict";

/**
 * Feature: what the page says about the connection, and what can be
 * pressed. Pure.
 * @param {Object} inputs
 * @param {string} inputs.state - idle, choosing, connecting, connected, lost, closed or failed
 * @param {(string|null)} inputs.failure - The code of the failure, when failed
 * @param {(string|null)} inputs.name - The sensor's name, when it has one
 * @param {boolean} inputs.browserReady - Whether this browser can reach a sensor
 * @param {boolean} inputs.hasLog - Whether anything happened that a log would hold
 * @returns {{state: string, textKey: string, values: Object, canConnect: boolean,
 *   canReconnect: boolean, canDisconnect: boolean, canSave: boolean}}
 */
module.exports = function describeConnectionFeature(inputs) {

    const failures = {
        CHOOSER_CLOSED: "sensor_failed_chooser",
        BLUETOOTH_NOT_ALLOWED: "sensor_failed_not_allowed",
        NOT_A_HEART_RATE_SENSOR: "sensor_failed_no_service",
        SENSOR_NOT_REACHED: "sensor_failed_not_reached"
    };

    let said;
    switch (inputs.state) {
    case "choosing":
        said = { state: "waiting", textKey: "sensor_state_choosing", values: {} };
        break;
    case "connecting":
        said = { state: "waiting", textKey: "sensor_state_connecting", values: {} };
        break;
    case "connected":
        said = inputs.name === null ?
            { state: "ok", textKey: "sensor_state_connected_unnamed", values: {} } :
            { state: "ok", textKey: "sensor_state_connected", values: { name: inputs.name } };
        break;
    case "lost":
        said = { state: "error", textKey: "sensor_state_lost", values: {} };
        break;
    case "closed":
        said = { state: "waiting", textKey: "sensor_state_closed", values: {} };
        break;
    case "failed":
        said = {
            state: "error",
            textKey: Object.hasOwn(failures, inputs.failure) ? failures[inputs.failure] : "sensor_failed_not_reached",
            values: {}
        };
        break;
    default:
        said = { state: "waiting", textKey: "sensor_state_idle", values: {} };
    }

    //=====================
    // One thing at a time: while a sensor is being chosen or connected, or
    // is connected, no second one is started. "Connect again" is for a
    // sensor whose connection was lost: the browser knows it already and
    // asks nothing.
    //======================
    const busy = inputs.state === "choosing" || inputs.state === "connecting" || inputs.state === "connected";
    said.canConnect = inputs.browserReady === true && !busy;
    said.canReconnect = inputs.browserReady === true && inputs.state === "lost";
    // A sensor that does not answer can be given up: a browser may wait for
    // it without end, and the page must not be stuck with what it has
    // recorded. While the browser's list is open, the list is what is closed.
    said.canDisconnect = inputs.state === "connected" || inputs.state === "connecting";
    said.canSave = inputs.hasLog === true;
    return said;
};
