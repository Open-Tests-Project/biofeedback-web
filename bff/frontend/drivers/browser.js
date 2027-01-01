"use strict";

//=====================
// Driver: what this browser, at this address, can do. A page reaches a
// Bluetooth sensor only in a browser that has Web Bluetooth (Chrome and
// Edge; not Safari, not Firefox), only from a secure address (localhost or
// https), and only when the device has a Bluetooth radio that is on.
//======================
module.exports = {
    // An id that no other session has: a UUID, drawn by the browser.
    newId: function newId() {
        return crypto.randomUUID();
    },
    //=====================
    // Whether a page can record a camera and a microphone here: the
    // browser gives both only at a secure address, says when each picture
    // is shown only where it has requestVideoFrameCallback, and measures
    // sound apart from the page only where it has an audio thread a page
    // can program (AudioWorklet).
    //======================
    readRecordingAbilities: function readRecordingAbilities() {
        return {
            isSecureContext: window.isSecureContext === true,
            hasMedia: typeof navigator.mediaDevices === "object" && navigator.mediaDevices !== null && typeof navigator.mediaDevices.getUserMedia === "function",
            hasPictureTimes: typeof HTMLVideoElement === "function" && typeof HTMLVideoElement.prototype.requestVideoFrameCallback === "function",
            hasAudioThread: typeof AudioContext === "function" && typeof AudioWorkletNode === "function"
        };
    },
    readAbilities: async function readAbilities() {
        const hasBluetooth = typeof navigator.bluetooth === "object" && navigator.bluetooth !== null;
        let bluetoothAvailable = false;
        if (hasBluetooth && typeof navigator.bluetooth.getAvailability === "function") {
            bluetoothAvailable = await navigator.bluetooth.getAvailability();
        }
        return {
            isSecureContext: window.isSecureContext === true,
            hasBluetooth: hasBluetooth,
            bluetoothAvailable: bluetoothAvailable === true
        };
    }
};
