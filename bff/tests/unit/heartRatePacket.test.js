"use strict";

// The reading of a heart-rate packet, held to the cases of the shared
// repository (open-tests-spec, biofeedback/cases), of which
// tests/shared/heart-rate-packet-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const intervalToMs = require("frontend/src/features/intervalToMs");
const bytesToHex = require("frontend/src/features/bytesToHex");

const copy = path.resolve(process.cwd(), "tests", "shared", "heart-rate-packet-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

function fromHex(written) {
    return written === "" ? [] : written.split(" ").map(function byte(pair) {
        return parseInt(pair, 16);
    });
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/heart-rate-packet-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 36);
    for (const one of shared.cases) {
        // The same from a plain list and from the bytes a browser hands over.
        for (const bytes of [fromHex(one.bytes), Uint8Array.from(fromHex(one.bytes))]) {
            const parsed = parseHeartRatePacket(bytes);
            if (Object.hasOwn(one, "refused")) {
                assert.deepEqual(parsed, { ok: false, reason: one.refused }, one.name);
            } else {
                assert.deepEqual(parsed, {
                    ok: true,
                    heartRate: one.gives.heartRate,
                    contact: one.gives.contact,
                    energyExpended: one.gives.energyExpended,
                    intervals: one.gives.intervals
                }, one.name);
                assert.deepEqual(parsed.intervals.map(intervalToMs), one.gives.intervalsMs, one.name);
            }
        }
    }
});

test("every flag byte with tails of several lengths is read or refused, and never throws", function () {
    const reasons = new Set(["empty", "reserved-flags", "cut-short", "unexpected-bytes"]);
    let read = 0;
    for (let flags = 0; flags < 256; flags += 1) {
        for (const rest of [[], [72], [72, 0], [72, 0, 4], [72, 0, 4, 1], [72, 0, 16, 39, 0, 4]]) {
            const parsed = parseHeartRatePacket([flags].concat(rest));
            if (parsed.ok) {
                read += 1;
                assert.equal(flags & 0xE0, 0);
                assert.ok(Number.isInteger(parsed.heartRate));
                assert.ok(["detected", "not-detected", "not-supported"].includes(parsed.contact));
                assert.equal(parsed.energyExpended === null, (flags & 0x08) === 0);
                // Every byte is accounted for.
                const used = 1 + ((flags & 0x01) ? 2 : 1) + ((flags & 0x08) ? 2 : 0) + parsed.intervals.length * 2;
                assert.equal(used, 1 + rest.length);
            } else {
                assert.ok(reasons.has(parsed.reason), parsed.reason);
            }
        }
    }
    // Counted by hand: of the 32 flag bytes without a bit not in use, the
    // two bits for the contact never decide (a factor of 4), and the other
    // three fit a tail of 1, 2, 3, 4 and 6 bytes in 2, 2, 3, 3 and 2 ways.
    assert.equal(read, 4 * (2 + 2 + 3 + 3 + 2));
});

test("a packet is not changed by being read", function () {
    const bytes = Uint8Array.from([0x10, 0x48, 0x00, 0x04]);
    parseHeartRatePacket(bytes);
    assert.deepEqual(Array.from(bytes), [0x10, 0x48, 0x00, 0x04]);
});

test("bytes are written as the shared cases write them", function () {
    assert.equal(bytesToHex([]), "");
    assert.equal(bytesToHex([0, 9, 10, 255]), "00 09 0A FF");
    for (const one of shared.cases) {
        assert.equal(bytesToHex(Uint8Array.from(fromHex(one.bytes))), one.bytes);
    }
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "heart-rate-packet-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
