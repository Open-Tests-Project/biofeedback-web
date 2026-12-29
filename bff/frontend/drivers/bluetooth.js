"use strict";

//=====================
// Driver: a heart-rate sensor over Web Bluetooth.
// It speaks Bluetooth's standard heart-rate service, which any strap that
// follows the standard has, and passes every packet on as it came, with the
// time it arrived. What a packet means is not decided here
// (frontend/src/features/parseHeartRatePacket.js reads it).
//
// A browser lets a page ask for a device only after a person pressed
// something, and shows its own list to choose from: the page never sees a
// device the person did not pick.
//======================

const HEART_RATE_SERVICE = "heart_rate";
const HEART_RATE_MEASUREMENT = "heart_rate_measurement";
const BATTERY_SERVICE = "battery_service";
const BATTERY_LEVEL = "battery_level";
const DEVICE_INFORMATION = "device_information";

// The bytes of a value as a run of their own: the browser may use the same
// memory again for the next packet.
function copyBytes(view) {
    return new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength));
}

// One value of the sensor, or null when the sensor does not have it or
// will not give it: what a strap tells about itself is welcome, never needed.
async function readValue(server, service, characteristic) {
    try {
        const found = await (await server.getPrimaryService(service)).getCharacteristic(characteristic);
        return await found.readValue();
    } catch (error) {
        return null;
    }
}

async function readText(server, characteristic) {
    const view = await readValue(server, DEVICE_INFORMATION, characteristic);
    if (view === null) {
        return null;
    }
    // A text may end in zero bytes, which are not part of it.
    return new TextDecoder("utf-8").decode(copyBytes(view)).replace(/\u0000+$/, "");
}

module.exports = {

    //=====================
    // Lets the person choose a sensor in the browser's own list, which
    // shows only devices that have the heart-rate service. Throws when the
    // list is closed without a choice (NotFoundError) or the browser does
    // not allow Bluetooth here (SecurityError, or no Bluetooth at all).
    //======================
    requestHeartRateSensor: async function requestHeartRateSensor() {
        return navigator.bluetooth.requestDevice({
            filters: [{ services: [HEART_RATE_SERVICE] }],
            optionalServices: [BATTERY_SERVICE, DEVICE_INFORMATION]
        });
    },

    //=====================
    // Connects to a sensor the person chose and asks it to send its
    // packets. From then on:
    //   onPacket({ receivedAt, bytes })   for every packet, as it came
    //   onDisconnected({ at })            once, when the connection is lost
    // Both times are performance.now(), in milliseconds since the page was
    // opened: a clock that never goes back. receivedAt is taken first thing
    // on arrival; it is when the packet reached the page, which is later
    // than the heartbeats in it by an amount that changes.
    // The same device can be opened again after its connection was lost.
    //======================
    openHeartRate: async function openHeartRate(inputs) {

        const device = inputs.device;
        const connection = { device: device, server: null, characteristic: null, packetArrived: null, disconnected: null };

        connection.packetArrived = function packetArrived(event) {
            const receivedAt = performance.now();
            inputs.onPacket({ receivedAt: receivedAt, bytes: copyBytes(event.target.value) });
        };

        // A lost connection takes its listeners with it, so that opening the
        // device again does not leave two of each.
        connection.disconnected = function disconnected() {
            const at = performance.now();
            module.exports.forget(connection);
            inputs.onDisconnected({ at: at });
        };

        try {
            connection.server = await device.gatt.connect();
            const service = await connection.server.getPrimaryService(HEART_RATE_SERVICE);
            connection.characteristic = await service.getCharacteristic(HEART_RATE_MEASUREMENT);
            // The listeners are there before the sensor is told to send, so
            // that the first packet is not missed.
            connection.characteristic.addEventListener("characteristicvaluechanged", connection.packetArrived);
            device.addEventListener("gattserverdisconnected", connection.disconnected);
            await connection.characteristic.startNotifications();
        } catch (error) {
            // Half a connection is none: nothing is left listening or connected.
            module.exports.forget(connection);
            if (device.gatt.connected) {
                device.gatt.disconnect();
            }
            throw error;
        }
        return connection;
    },

    //=====================
    // What the sensor tells about itself. Every member is null when the
    // sensor does not say. The serial number is not asked for: browsers do
    // not give it to a page, and nothing here needs to tell two people's
    // straps apart beyond the name the strap shows.
    //======================
    readFacts: async function readFacts(connection) {
        const server = connection.server;
        const battery = await readValue(server, BATTERY_SERVICE, BATTERY_LEVEL);
        return {
            name: typeof connection.device.name === "string" && connection.device.name !== "" ? connection.device.name : null,
            manufacturer: await readText(server, "manufacturer_name_string"),
            model: await readText(server, "model_number_string"),
            firmware: await readText(server, "firmware_revision_string"),
            batteryPercent: battery !== null && battery.byteLength >= 1 ? battery.getUint8(0) : null
        };
    },

    // Takes the listeners of a connection away. Safe to call twice.
    forget: function forget(connection) {
        if (connection.characteristic !== null) {
            connection.characteristic.removeEventListener("characteristicvaluechanged", connection.packetArrived);
        }
        connection.device.removeEventListener("gattserverdisconnected", connection.disconnected);
    },

    //=====================
    // Ends a connection because the person asked: the sensor is told to
    // stop sending, then let go. onDisconnected is not called, since the
    // connection was not lost. A sensor that is already gone is left alone.
    //======================
    close: async function close(connection) {
        module.exports.forget(connection);
        if (!connection.device.gatt.connected) {
            return;
        }
        try {
            await connection.characteristic.stopNotifications();
        } catch (error) {
            // The sensor went away between the check and the request:
            // there is nothing left to stop.
        }
        connection.device.gatt.disconnect();
    }
};
