"use strict";

// The beats against the clock, held to the cases of the shared repository
// (open-tests-spec, biofeedback/cases), of which
// tests/shared/beats-against-clock-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const addPacketToSpans = require("frontend/src/features/addPacketToSpans");
const endSpan = require("frontend/src/features/endSpan");
const beatsAgainstClock = require("frontend/src/features/beatsAgainstClock");

const copy = path.resolve(process.cwd(), "tests", "shared", "beats-against-clock-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

// A recording as the cases write it, received as a page receives it: packet
// by packet, and the connection lost at the end of each.
function spansOf(connections) {
    const spans = [];
    for (const packets of connections) {
        for (const packet of packets) {
            addPacketToSpans({ spans: spans, receivedAt: packet.atMs, parsed: { ok: true, intervals: packet.intervals } });
        }
        endSpan(spans);
    }
    return spans;
}

function near(value, expected, where) {
    if (expected === null) {
        assert.equal(value, null, where);
        return;
    }
    assert.equal(typeof value, "number", where);
    assert.ok(Math.abs(value - expected) <= 1e-9 * Math.abs(expected), where + ": " + value + " is not " + expected);
}

test("the copy is the file of cases this test was written for", function () {
    assert.equal(shared.format, "open-tests/beats-against-clock-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 22);
});

test("every case of the shared repository gives what is written for it", function () {
    for (const one of shared.cases) {
        const found = beatsAgainstClock(spansOf(one.connections));
        assert.deepEqual(Object.keys(found).sort(), ["beatsMs", "clockMs"], one.name);
        near(found.clockMs, one.gives.clockMs, one.name + ", the clock");
        near(found.beatsMs, one.gives.beatsMs, one.name + ", the beats");
    }
});

test("no figure is null and not zero, and two packets at the same time have one", function () {
    assert.deepEqual(beatsAgainstClock([]), { clockMs: null, beatsMs: null });
    assert.deepEqual(beatsAgainstClock([[]]), { clockMs: null, beatsMs: null });
    assert.deepEqual(beatsAgainstClock([[{ at: 5, units: 1024 }]]), { clockMs: null, beatsMs: null });
    assert.deepEqual(beatsAgainstClock([[{ at: 5, units: 1024 }, { at: 5, units: 0 }]]), { clockMs: 0, beatsMs: 0 });
});

test("the beats of the first packet are not counted, and a packet with no beat is not a packet of the figure", function () {
    const spans = [];
    function received(at, bytes) {
        return addPacketToSpans({ spans: spans, receivedAt: at, parsed: parseHeartRatePacket(bytes) });
    }
    assert.equal(received(100, [0x10, 60]), spans);                             // no beat before the first
    assert.deepEqual(spans, []);
    received(1100, [0x10, 60, 0x00, 0x08, 0x00, 0x08]);                         // two beats that ended before it came
    received(2100, [0x10, 60]);                                                 // none
    received(3100, [0x10, 60, 0x00, 0x04, 0x00, 0x04]);                         // two of a second
    received(4600, [0x10, 60, 0x00, 0x02]);                                     // one of half a second
    received(5600, [0x00, 60]);                                                 // none after the last
    assert.deepEqual(spans, [[{ at: 1100, units: 4096 }, { at: 3100, units: 2048 }, { at: 4600, units: 512 }]]);
    assert.deepEqual(beatsAgainstClock(spans), { clockMs: 3500, beatsMs: 2500 });
});

test("a packet that cannot be read is not counted: what it held is missing from the beats", function () {
    const spans = [];
    addPacketToSpans({ spans: spans, receivedAt: 0, parsed: parseHeartRatePacket([0x10, 60, 0x00, 0x04]) });
    addPacketToSpans({ spans: spans, receivedAt: 1000, parsed: parseHeartRatePacket([0x20, 60, 0x00, 0x04]) });
    assert.equal(parseHeartRatePacket([0x20, 60, 0x00, 0x04]).ok, false);
    addPacketToSpans({ spans: spans, receivedAt: 2000, parsed: parseHeartRatePacket([0x10, 60, 0x00, 0x04]) });
    assert.equal(spans.length, 1);
    assert.deepEqual(beatsAgainstClock(spans), { clockMs: 2000, beatsMs: 1000 });
});

test("the time between two connections is in neither figure, and a span is not ended twice", function () {
    const spans = [];
    const second = { ok: true, intervals: [1024] };
    assert.deepEqual(endSpan(spans), []);
    assert.equal(addPacketToSpans({ spans: spans, receivedAt: 0, parsed: second }), spans);
    assert.equal(addPacketToSpans({ spans: spans, receivedAt: 1000, parsed: second }), spans);
    assert.equal(endSpan(spans), spans);
    endSpan(spans);
    assert.equal(spans.length, 2);
    addPacketToSpans({ spans: spans, receivedAt: 61000, parsed: second });
    assert.deepEqual(beatsAgainstClock(spans), { clockMs: 1000, beatsMs: 1000 });
    addPacketToSpans({ spans: spans, receivedAt: 62500, parsed: { ok: true, intervals: [512, 512, 256] } });
    assert.deepEqual(beatsAgainstClock(spans), { clockMs: 2500, beatsMs: 2250 });
    // A connection that brought one packet with a beat adds nothing.
    endSpan(spans);
    addPacketToSpans({ spans: spans, receivedAt: 90000, parsed: second });
    assert.deepEqual(beatsAgainstClock(spans), { clockMs: 2500, beatsMs: 2250 });
    assert.equal(spans.length, 3);
});

test("the beats add up exactly, also when no interval is a whole millisecond", function () {
    const spans = [];
    for (let number = 0; number <= 1000; number += 1) {
        addPacketToSpans({ spans: spans, receivedAt: number * 1000, parsed: parseHeartRatePacket([0x10, 60, 0x01, 0x04]) });   // 1025/1024 s each
    }
    const found = beatsAgainstClock(spans);
    assert.equal(found.beatsMs, 1000 * 1025 * 125 / 128);
    assert.equal(found.beatsMs, 1000976.5625);
    assert.equal(found.clockMs, 1000000);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "beats-against-clock-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});

test("working the figure out changes no span", function () {
    const spans = spansOf([[{ atMs: 0, intervals: [1000] }, { atMs: 990.5, intervals: [1010, 20] }], [{ atMs: 5000, intervals: [1] }]]);
    const before = JSON.stringify(spans);
    beatsAgainstClock(spans);
    assert.equal(JSON.stringify(spans), before);
});
