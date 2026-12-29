"use strict";

// The rules of the sensor check that need no browser: the count of what a
// sensor sends, what the page says about it, and the log.

const test = require("node:test");
const assert = require("node:assert/strict");

const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const formatValues = require("frontend/src/features/formatValues");
const newTally = require("frontend/pages/sensor-check/src/features/newTally");
const addPacketToTally = require("frontend/pages/sensor-check/src/features/addPacketToTally");
const summarizeTally = require("frontend/pages/sensor-check/src/features/summarizeTally");
const describeTally = require("frontend/pages/sensor-check/src/features/describeTally");
const describeLive = require("frontend/pages/sensor-check/src/features/describeLive");
const describeFacts = require("frontend/pages/sensor-check/src/features/describeFacts");
const describeConnection = require("frontend/pages/sensor-check/src/features/describeConnection");
const describeSensorFailure = require("frontend/pages/sensor-check/src/features/describeSensorFailure");
const buildLog = require("frontend/pages/sensor-check/src/features/buildLog");
const decideLateSensor = require("frontend/pages/sensor-check/src/features/decideLateSensor");

function packet(bytes) {
    return parseHeartRatePacket(bytes);
}

// A tally from packets given as [receivedAt, bytes, hidden].
function tallyOf(packets) {
    const tally = newTally();
    for (const one of packets) {
        addPacketToTally({ tally: tally, receivedAt: one[0], parsed: packet(one[1]), hidden: one[2] === true });
    }
    return tally;
}

test("a new tally has nothing in it, and two do not share their lists", function () {
    const one = newTally();
    const other = newTally();
    one.gapsMs.push(1);
    one.packetsByIntervals[0] += 1;
    assert.deepEqual(other.gapsMs, []);
    assert.deepEqual(other.packetsByIntervals, [0, 0, 0, 0]);
    assert.deepEqual(summarizeTally(other), {
        packets: 0, refused: 0, packetsWhileHidden: 0, intervals: 0, packetsByIntervals: [0, 0, 0, 0],
        gapMedianMs: null, gapShortestMs: null, gapLongestMs: null, beatsMs: null, clockMs: null
    });
});

test("packets are counted by what they bring", function () {
    const tally = tallyOf([
        [1000, [0x10, 72, 0x00, 0x04]],                                     // one beat of 1000 ms
        [2000, [0x10, 72, 0x00, 0x04]],                                     // one
        [3100, [0x10, 72]],                                                 // none
        [4000, [0x10, 72, 0x00, 0x02, 0x00, 0x02], true],                   // two of 500 ms, page hidden
        [5000, [0x10, 72, 0x00, 0x01, 0x00, 0x01, 0x00, 0x01, 0x00, 0x01]], // four of 250 ms
        [6500, [0x20, 72]],                                                 // not readable
        [7000, [0x00, 72]]                                                  // no intervals announced
    ]);
    const summary = summarizeTally(tally);
    assert.equal(summary.packets, 7);
    assert.equal(summary.refused, 1);
    assert.equal(summary.packetsWhileHidden, 1);
    assert.equal(summary.intervals, 8);
    assert.deepEqual(summary.packetsByIntervals, [2, 2, 1, 1]);
    // The times between packets: 1000, 1100, 900, 1000, 1500, 500.
    assert.equal(summary.gapShortestMs, 500);
    assert.equal(summary.gapLongestMs, 1500);
    assert.equal(summary.gapMedianMs, 1000);
    // The beats after the first packet: 1000 + 0 + 1000 + 1000 = 3000 ms of 6000 on the clock.
    assert.equal(summary.beatsMs, 3000);
    assert.equal(summary.clockMs, 6000);
});

test("the middle of the times between packets, with an odd and an even count", function () {
    assert.equal(summarizeTally(tallyOf([[0, [0, 72]], [10, [0, 72]]])).gapMedianMs, 10);
    assert.equal(summarizeTally(tallyOf([[0, [0, 72]], [10, [0, 72]], [40, [0, 72]]])).gapMedianMs, 20);
    assert.equal(summarizeTally(tallyOf([[0, [0, 72]], [10, [0, 72]], [40, [0, 72]], [45, [0, 72]]])).gapMedianMs, 10);
    // One long silence moves the mean and not the middle.
    const silent = tallyOf([[0, [0, 72]], [1000, [0, 72]], [2000, [0, 72]], [3000, [0, 72]], [63000, [0, 72]]]);
    assert.equal(summarizeTally(silent).gapMedianMs, 1000);
    assert.equal(summarizeTally(silent).gapLongestMs, 60000);
});

test("the beats add up exactly, also when no interval is a whole millisecond", function () {
    const packets = [[0, [0x10, 60]]];
    for (let number = 1; number <= 1000; number += 1) {
        packets.push([number * 1000, [0x10, 60, 0x01, 0x04]]);   // 1025/1024 s each
    }
    const summary = summarizeTally(tallyOf(packets));
    assert.equal(summary.beatsMs, 1000 * 1025 * 125 / 128);
    assert.equal(summary.beatsMs, 1000976.5625);
});

test("summing up does not change the tally", function () {
    const tally = tallyOf([[30, [0, 72]], [10, [0, 72]], [20, [0, 72]]]);
    const before = JSON.stringify(tally);
    summarizeTally(tally).packetsByIntervals[0] = 99;
    assert.equal(JSON.stringify(tally), before);
});

test("what the page says of the figures, and that an unknown one is not shown as zero", function () {
    const empty = describeTally({ summary: summarizeTally(newTally()), connectionsLost: 0 });
    assert.deepEqual(empty.packets, { textKey: "sensor_count_value", values: { value: 0 } });
    for (const line of ["between", "perPacket", "covered"]) {
        assert.deepEqual(empty[line], { textKey: "sensor_unknown", values: {} }, line);
    }
    const one = describeTally({ summary: summarizeTally(tallyOf([[0, [0x20, 72]]])), connectionsLost: 0 });
    assert.deepEqual(one.perPacket, { textKey: "sensor_unknown", values: {} });

    const tally = tallyOf([[1000, [0x10, 72, 0x00, 0x04]], [2000.4, [0x10, 72, 0xB4, 0x03]], [3099.6, [0x10, 72]]]);
    const said = describeTally({ summary: summarizeTally(tally), connectionsLost: 2 });
    assert.deepEqual(said.between, { textKey: "sensor_between_value", values: { median: 1050, shortest: 1000, longest: 1099 } });
    assert.deepEqual(said.perPacket, { textKey: "sensor_per_packet_value", values: { none: 1, one: 2, two: 0, more: 0 } });
    // 948/1024 s = 925.78125 ms of beats in 2099.6 ms.
    assert.deepEqual(said.covered, { textKey: "sensor_covered_value", values: { beats: 0.9, clock: 2.1 } });
    assert.deepEqual(said.lost, { textKey: "sensor_count_value", values: { value: 2 } });
    assert.deepEqual(said.intervals, { textKey: "sensor_count_value", values: { value: 2 } });
});

test("what the page says of the last packet", function () {
    assert.deepEqual(describeLive(null), {
        heartRate: { textKey: "sensor_unknown", values: {} },
        contact: { textKey: "sensor_unknown", values: {} },
        intervals: { textKey: "sensor_unknown", values: {}, list: [] }
    });
    const said = describeLive(packet([0x16, 62, 0xB4, 0x03, 0xC6, 0x03]));
    assert.deepEqual(said.heartRate, { textKey: "sensor_heart_rate_value", values: { value: 62 } });
    assert.equal(said.contact.textKey, "sensor_contact_detected");
    assert.deepEqual(said.intervals, { textKey: "sensor_intervals_value", values: {}, list: [925.8, 943.4] });
    assert.equal(describeLive(packet([0x04, 0])).contact.textKey, "sensor_contact_not_detected");
    assert.equal(describeLive(packet([0x00, 72])).contact.textKey, "sensor_contact_not_supported");
    assert.equal(describeLive(packet([0x10, 72])).intervals.textKey, "sensor_intervals_none");
});

test("what the sensor does not say about itself is shown as not known", function () {
    const none = describeFacts(null);
    for (const line of ["name", "manufacturer", "model", "firmware", "battery"]) {
        assert.deepEqual(none[line], { textKey: "sensor_unknown", values: {} }, line);
    }
    const said = describeFacts({ name: "Polar H10 12345678", manufacturer: null, model: "", firmware: "5.0.0", batteryPercent: 0 });
    assert.deepEqual(said.name, { textKey: "sensor_fact_value", values: { value: "Polar H10 12345678" } });
    assert.equal(said.manufacturer.textKey, "sensor_unknown");
    assert.equal(said.model.textKey, "sensor_unknown");
    // A battery at 0 is a battery at 0, not an unknown one.
    assert.deepEqual(said.battery, { textKey: "sensor_battery_value", values: { value: 0 } });
});

test("what can be pressed in each state of the connection", function () {
    function said(state, more) {
        return describeConnection(Object.assign({ state: state, failure: null, name: null, browserReady: true, hasLog: false }, more));
    }
    const expected = {
        idle: [true, false, false], choosing: [false, false, false], connecting: [false, false, true],
        connected: [false, false, true], lost: [true, true, false], closed: [true, false, false], failed: [true, false, false]
    };
    for (const state of Object.keys(expected)) {
        const now = said(state, {});
        assert.deepEqual([now.canConnect, now.canReconnect, now.canDisconnect], expected[state], state);
        assert.equal(now.canSave, false);
        // In a browser that cannot reach a sensor nothing is started.
        const unable = said(state, { browserReady: false, hasLog: true });
        assert.equal(unable.canConnect, false, state);
        assert.equal(unable.canReconnect, false, state);
        assert.equal(unable.canSave, true);
    }
    assert.deepEqual(said("connected", { name: "Polar H10 12345678" }).values, { name: "Polar H10 12345678" });
    assert.equal(said("connected", {}).textKey, "sensor_state_connected_unnamed");
    assert.equal(said("connected", {}).state, "ok");
    assert.equal(said("lost", {}).state, "error");
    assert.equal(said("nonsense", {}).textKey, "sensor_state_idle");
    assert.equal(said("failed", { failure: "CHOOSER_CLOSED" }).textKey, "sensor_failed_chooser");
    assert.equal(said("failed", { failure: "BLUETOOTH_NOT_ALLOWED" }).textKey, "sensor_failed_not_allowed");
    assert.equal(said("failed", { failure: "NOT_A_HEART_RATE_SENSOR" }).textKey, "sensor_failed_no_service");
    assert.equal(said("failed", { failure: "SENSOR_NOT_REACHED" }).textKey, "sensor_failed_not_reached");
    assert.equal(said("failed", { failure: "toString" }).textKey, "sensor_failed_not_reached");
});

test("why a sensor could not be connected, from the browser's name for it", function () {
    assert.equal(describeSensorFailure("NotFoundError"), "CHOOSER_CLOSED");
    assert.equal(describeSensorFailure("SecurityError"), "BLUETOOTH_NOT_ALLOWED");
    assert.equal(describeSensorFailure("NotAllowedError"), "BLUETOOTH_NOT_ALLOWED");
    assert.equal(describeSensorFailure("TypeError"), "BLUETOOTH_NOT_ALLOWED");
    assert.equal(describeSensorFailure("NotSupportedError"), "NOT_A_HEART_RATE_SENSOR");
    assert.equal(describeSensorFailure("NetworkError"), "SENSOR_NOT_REACHED");
    assert.equal(describeSensorFailure(undefined), "SENSOR_NOT_REACHED");
});

test("a sensor that answers late is let go, unless the person is with it again", function () {
    for (const state of ["idle", "choosing", "lost", "closed", "failed"]) {
        assert.equal(decideLateSensor({ state: state, sameDevice: true }), "let-go", state);
        assert.equal(decideLateSensor({ state: state, sameDevice: false }), "let-go", state);
    }
    for (const state of ["connecting", "connected"]) {
        assert.equal(decideLateSensor({ state: state, sameDevice: true }), "keep-connected", state);
        assert.equal(decideLateSensor({ state: state, sameDevice: false }), "let-go", state);
    }
});

test("the log is one JSON object a line, the first saying what the file is", function () {
    const entries = [
        { type: "connecting", t: 1500.5, name: "Polar H10 12345678" },
        { type: "packet", t: 2000.25, bytes: "10 48 00 04" },
        { type: "lost", t: 3000 }
    ];
    const log = buildLog({ openedAt: "2026-12-29T20:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0", entries: entries });
    assert.ok(log.endsWith("\n"));
    const lines = log.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    assert.deepEqual(lines[0], {
        format: "open-tests/biofeedback-sensor-check-log", formatVersion: 1,
        openedAt: "2026-12-29T20:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0"
    });
    assert.deepEqual(lines.slice(1), entries);
    // A name with a line break in it does not break the file's lines.
    const odd = buildLog({ openedAt: "x", userAgent: "y", appVersion: "z", entries: [{ type: "connecting", t: 1, name: "A\nB\u2028C" }] });
    assert.equal(odd.trimEnd().split("\n").length, 2);
    assert.equal(JSON.parse(odd.trimEnd().split("\n")[1]).name, "A\nB\u2028C");
    // With nothing in it the log is its first line.
    assert.equal(buildLog({ openedAt: "x", userAgent: "y", appVersion: "z", entries: [] }).trimEnd().split("\n").length, 1);
});

test("numbers are written as the page's language writes them, and texts are left alone", function () {
    assert.deepEqual(formatValues({ a: 1234.5, b: "Polar H10 12345678", c: 0, d: 62 }, "en"), { a: "1,234.5", b: "Polar H10 12345678", c: "0", d: "62" });
    // Italian separates the thousands from five digits on.
    assert.equal(formatValues({ a: 1234.5 }, "it").a, "1234,5");
    assert.equal(formatValues({ a: 12345.5 }, "it").a, "12.345,5");
    assert.equal(formatValues({ a: 925.78125 }, "en").a, "925.8");
});
