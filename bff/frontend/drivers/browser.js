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
