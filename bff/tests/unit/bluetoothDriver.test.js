"use strict";

// The driver of the heart-rate sensor and the service that connects one,
// against a strap that is not there (tests/helpers/installFakeStrap.js).

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const installFakeStrap = require(path.resolve(process.cwd(), "tests", "helpers", "installFakeStrap"));
const bluetooth = require("frontend/drivers/bluetooth");
const connectSensor = require("frontend/pages/sensor-check/src/services/connectSensor");
const disconnectSensor = require("frontend/pages/sensor-check/src/services/disconnectSensor");
const dropLateSensor = require("frontend/pages/sensor-check/src/services/dropLateSensor");

// What a connection passes on, kept in order.
function listener() {
    const heard = { packets: [], lost: [], chosen: [] };
    heard.onPacket = function onPacket(packet) {
        heard.packets.push(packet);
    };
    heard.onDisconnected = function onDisconnected(event) {
        heard.lost.push(event);
    };
    heard.onChosen = function onChosen(device) {
        heard.chosen.push(device);
    };
    return heard;
}

test("the person is asked for a device that has the heart-rate service", async function () {
    const strap = installFakeStrap({});
    const device = await bluetooth.requestHeartRateSensor();
    assert.equal(device, strap.device);
    assert.deepEqual(strap.asked, [{
        filters: [{ services: ["heart_rate"] }],
        optionalServices: ["battery_service", "device_information"]
    }]);
});

test("every packet is passed on as it came, with the time it arrived", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const before = performance.now();
    const connection = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.equal(strap.notifying, true);

    assert.equal(strap.send("10 48 00 04"), true);
    strap.send("");
    strap.send("20 48");
    assert.equal(heard.packets.length, 3);
    assert.ok(heard.packets[0].bytes instanceof Uint8Array);
    assert.deepEqual(Array.from(heard.packets[0].bytes), [0x10, 0x48, 0x00, 0x04]);
    // A packet with no byte, and one that cannot be read, are passed on too.
    assert.deepEqual(Array.from(heard.packets[1].bytes), []);
    assert.deepEqual(Array.from(heard.packets[2].bytes), [0x20, 0x48]);
    for (const packet of heard.packets) {
        assert.ok(packet.receivedAt >= before && packet.receivedAt <= performance.now());
    }
    assert.ok(heard.packets[0].receivedAt <= heard.packets[1].receivedAt);
    await bluetooth.close(connection);
});

test("the bytes passed on are the driver's own copy", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const connection = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    // A value that lies inside a larger piece of memory, as a browser may hand it.
    const memory = Uint8Array.from([0xAA, 0x10, 0x48, 0x00, 0x04, 0xBB]);
    strap.measurement.fire("characteristicvaluechanged", { target: { value: new DataView(memory.buffer, 1, 4) } });
    memory.fill(0);
    assert.deepEqual(Array.from(heard.packets[0].bytes), [0x10, 0x48, 0x00, 0x04]);
    await bluetooth.close(connection);
});

test("what the sensor tells about itself, and nothing when it tells nothing", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const connection = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.deepEqual(await bluetooth.readFacts(connection), {
        name: "Polar H10 12345678", manufacturer: "Polar Electro Oy", model: "H10", firmware: "5.0.0", batteryPercent: 87
    });
    await bluetooth.close(connection);

    const silent = installFakeStrap({ facts: false, name: "" });
    const other = await bluetooth.openHeartRate({ device: silent.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.deepEqual(await bluetooth.readFacts(other), { name: null, manufacturer: null, model: null, firmware: null, batteryPercent: null });
    await bluetooth.close(other);
});

test("a lost connection is told once, and leaves nothing listening", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const before = performance.now();
    await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.equal(strap.device.listening("gattserverdisconnected"), 1);
    assert.equal(strap.measurement.listening("characteristicvaluechanged"), 1);

    strap.drop();
    assert.equal(heard.lost.length, 1);
    assert.ok(heard.lost[0].at >= before);
    assert.equal(strap.device.listening("gattserverdisconnected"), 0);
    assert.equal(strap.measurement.listening("characteristicvaluechanged"), 0);
    assert.equal(strap.send("10 48 00 04"), false);
    assert.equal(heard.packets.length, 0);
});

test("a sensor can be connected again after its connection was lost, with one listener of each", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    strap.drop();
    const again = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.equal(strap.connects, 2);
    assert.equal(strap.device.listening("gattserverdisconnected"), 1);
    assert.equal(strap.measurement.listening("characteristicvaluechanged"), 1);
    strap.send("10 48 00 04");
    // One packet is heard once.
    assert.equal(heard.packets.length, 1);
    strap.drop();
    assert.equal(heard.lost.length, 2);
    await bluetooth.close(again);
});

test("closing tells the sensor to stop, lets it go and is not a lost connection", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const connection = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    await bluetooth.close(connection);
    assert.equal(strap.stops, 1);
    assert.equal(strap.device.gatt.connected, false);
    assert.equal(heard.lost.length, 0);
    assert.equal(strap.device.listening("gattserverdisconnected"), 0);
    assert.equal(strap.measurement.listening("characteristicvaluechanged"), 0);
    // Closing twice, or closing a sensor that is gone, does no harm.
    await bluetooth.close(connection);
    assert.equal(strap.stops, 1);
});

test("a connection that fails half way leaves nothing connected or listening", async function () {
    const strap = installFakeStrap({ heartRate: false });
    const heard = listener();
    await assert.rejects(bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected }), { name: "NotSupportedError" });
    assert.equal(strap.device.gatt.connected, false);
    assert.equal(strap.device.listening("gattserverdisconnected"), 0);
    assert.equal(strap.measurement.listening("characteristicvaluechanged"), 0);
    // Letting go was our doing, not a lost connection.
    assert.equal(heard.lost.length, 0);
});

test("the service connects a sensor the person chooses and gives it back with what it says of itself", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const result = await connectSensor({ device: null, onChosen: heard.onChosen, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.equal(result.ok, true);
    assert.equal(result.data.device, strap.device);
    assert.equal(result.data.facts.model, "H10");
    assert.deepEqual(heard.chosen, [strap.device]);
    assert.equal(strap.asked.length, 1);

    // Connected again, nobody is asked to choose.
    strap.drop();
    const again = await connectSensor({ device: strap.device, onChosen: heard.onChosen, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.equal(again.ok, true);
    assert.equal(strap.asked.length, 1);
    assert.equal(heard.chosen.length, 2);

    assert.deepEqual(await disconnectSensor({ connection: again.data.connection }), { ok: true, data: {} });
    assert.equal(strap.device.gatt.connected, false);
});

test("the service never throws: every way of not connecting is a result with its reason", async function () {
    const ways = [
        [{ chooser: "closed" }, "CHOOSER_CLOSED"],
        [{ bluetooth: false }, "BLUETOOTH_NOT_ALLOWED"],
        [{ reach: false }, "SENSOR_NOT_REACHED"],
        [{ heartRate: false }, "NOT_A_HEART_RATE_SENSOR"]
    ];
    for (const way of ways) {
        installFakeStrap(way[0]);
        const heard = listener();
        const result = await connectSensor({ device: null, onChosen: heard.onChosen, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
        assert.deepEqual(result, { ok: false, message: way[1], errors: [] }, way[1]);
    }
    // A connection that was never made cannot be closed, and that is a result too.
    assert.deepEqual(await disconnectSensor({ connection: null }), { ok: false, message: "SENSOR_NOT_CLOSED", errors: [] });
});

test("a sensor that answers late is let go, or only no longer listened to", async function () {
    const strap = installFakeStrap({});
    const heard = listener();
    const late = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    assert.deepEqual(await dropLateSensor({ connection: late, state: "closed", sameDevice: true }), { ok: true, data: { did: "let-go" } });
    assert.equal(strap.device.gatt.connected, false);
    assert.equal(heard.lost.length, 0);

    // The person is with the same sensor again: it stays connected, and the
    // late connection hears nothing more.
    const again = await bluetooth.openHeartRate({ device: strap.device, onPacket: heard.onPacket, onDisconnected: heard.onDisconnected });
    const other = listener();
    const current = await bluetooth.openHeartRate({ device: strap.device, onPacket: other.onPacket, onDisconnected: other.onDisconnected });
    assert.deepEqual(await dropLateSensor({ connection: again, state: "connecting", sameDevice: true }), { ok: true, data: { did: "keep-connected" } });
    assert.equal(strap.device.gatt.connected, true);
    strap.send("10 48 00 04");
    assert.equal(heard.packets.length, 0);
    assert.equal(other.packets.length, 1);
    await bluetooth.close(current);
    assert.deepEqual(await dropLateSensor({ connection: null, state: "closed", sameDevice: false }), { ok: false, message: "SENSOR_NOT_CLOSED", errors: [] });
});
