"use strict";

/**
 * Feature: what the page says about the browser, from what the browser can
 * do here. Pure: no request, no element, no store.
 * At an address that is not secure a browser hides the camera and the
 * microphone altogether, so "not secure" is asked first, or a person at
 * such an address would be told to change a browser that is the right one.
 * @param {Object} abilities
 * @param {boolean} abilities.isSecureContext
 * @param {boolean} abilities.hasMedia - Can ask for a camera and a microphone
 * @param {boolean} abilities.hasPictureTimes - Says when each picture is shown
 * @param {boolean} abilities.hasAudioThread - Can measure sound apart from the page
 * @returns {{state: string, textKey: string, values: Object}}
 */
module.exports = function describeBrowserFeature(abilities) {
    if (abilities.isSecureContext !== true) {
        return { state: "error", textKey: "speech_browser_insecure", values: {} };
    }
    if (abilities.hasMedia !== true || abilities.hasPictureTimes !== true || abilities.hasAudioThread !== true) {
        return { state: "error", textKey: "speech_browser_unsupported", values: {} };
    }
    return { state: "ok", textKey: "speech_browser_ready", values: {} };
};
