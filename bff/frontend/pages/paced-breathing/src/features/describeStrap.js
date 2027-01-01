"use strict";

/**
 * Feature: what the page says about the strap, and what can be pressed.
 * Pure.
 * @param {Object} inputs
 * @param {string} inputs.stage - setup, breathing or done
 * @param {string} inputs.state - idle, choosing, connecting, connected, lost, closed or failed
 * @param {(string|null)} inputs.failure - The code of the failure, when failed
 * @param {(string|null)} inputs.name - The strap's name, when it has one
 * @param {boolean} inputs.browserReady - Whether this browser can reach a strap
 * @param {boolean} inputs.protocolReady - Whether the page has a protocol it can run
 * @param {boolean} inputs.entryReady - Whether the participant code and the session number are both right or both empty
 * @returns {{state: string, textKey: string, values: Object, canConnect: boolean,
 *   connectAgain: boolean, canDisconnect: boolean, canStart: boolean}}
 */
module.exports = function describeStrapFeature(inputs) {

    const failures = {
        CHOOSER_CLOSED: "pacer_failed_chooser",
        BLUETOOTH_NOT_ALLOWED: "pacer_failed_not_allowed",
        NOT_A_HEART_RATE_SENSOR: "pacer_failed_no_service",
        SENSOR_NOT_REACHED: "pacer_failed_not_reached"
    };

    let said;
    switch (inputs.state) {
    case "choosing":
        said = { state: "waiting", textKey: "pacer_strap_choosing", values: {} };
        break;
    case "connecting":
        said = { state: "waiting", textKey: "pacer_strap_connecting", values: {} };
        break;
    case "connected":
        said = inputs.name === null ?
            { state: "ok", textKey: "pacer_strap_connected_unnamed", values: {} } :
            { state: "ok", textKey: "pacer_strap_connected", values: { name: inputs.name } };
        break;
    case "lost":
        said = { state: "error", textKey: "pacer_strap_lost", values: {} };
        break;
    case "closed":
        said = { state: "waiting", textKey: "pacer_strap_closed", values: {} };
        break;
    case "failed":
        said = {
            state: "error",
            textKey: Object.hasOwn(failures, inputs.failure) ? failures[inputs.failure] : "pacer_failed_not_reached",
            values: {}
        };
        break;
    default:
        said = { state: "waiting", textKey: "pacer_strap_idle", values: {} };
    }

    //=====================
    // The strap is seen to before the breathing, not during it: while the
    // circle is shown nothing else can be pressed but "Stop". A strap whose
    // connection was lost is connected again without the browser's list.
    //======================
    const busy = inputs.state === "choosing" || inputs.state === "connecting" || inputs.state === "connected";
    const waiting = inputs.state === "choosing" || inputs.state === "connecting";
    const inSetup = inputs.stage === "setup";
    said.canConnect = inSetup && inputs.browserReady === true && !busy;
    said.connectAgain = inputs.state === "lost";
    said.canDisconnect = inSetup && (inputs.state === "connected" || inputs.state === "connecting");
    // The circle can be followed without a strap; what cannot be done is to
    // start while a strap is half connected, since nobody could say whether
    // the breathing that follows was recorded from its start.
    // Nothing is started either when the page has no protocol it can run,
    // or while a participant code or a session number is half typed.
    said.canStart = inSetup && !waiting && inputs.protocolReady === true && inputs.entryReady === true;
    return said;
};
