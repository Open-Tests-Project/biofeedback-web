"use strict";

/**
 * Feature: what the page says about the browser, from what the browser can
 * do here. Pure: no request, no element, no store.
 * The order matters: at an address that is not secure a browser hides
 * Bluetooth altogether, so "not secure" is asked first, or a person at such
 * an address would be told to change a browser that is the right one.
 * @param {Object} abilities
 * @param {boolean} abilities.isSecureContext
 * @param {boolean} abilities.hasBluetooth
 * @param {boolean} abilities.bluetoothAvailable
 * @returns {{state: string, textKey: string, values: Object}}
 */
module.exports = function describeBrowserFeature(abilities) {
    if (abilities.isSecureContext !== true) {
        return { state: "error", textKey: "home_browser_insecure", values: {} };
    }
    if (abilities.hasBluetooth !== true) {
        return { state: "error", textKey: "home_browser_unsupported", values: {} };
    }
    if (abilities.bluetoothAvailable !== true) {
        return { state: "error", textKey: "home_browser_no_radio", values: {} };
    }
    return { state: "ok", textKey: "home_browser_ready", values: {} };
};
