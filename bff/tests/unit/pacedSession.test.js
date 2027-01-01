"use strict";

// The session file of the paced breathing: what the page runs of a
// protocol file, what it makes of a participant code and a session number,
// and the session it builds from its log, which the shared rules accept.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const findSessionProblems = require("frontend/src/features/findSessionProblems");
const measureBlock = require("frontend/src/features/measureBlock");
const planPacedBlock = require("frontend/pages/paced-breathing/src/features/planPacedBlock");
const describeSessionEntry = require("frontend/pages/paced-breathing/src/features/describeSessionEntry");
const buildSession = require("frontend/pages/paced-breathing/src/features/buildSession");
const describeSessionFile = require("frontend/pages/paced-breathing/src/features/describeSessionFile");

function read(...place) {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), ...place), "utf8"));
}
const six = read("protocols", "paced-breathing-six.json");
const threeBlocks = read("tests", "shared", "examples", "rest-paced-rest.json");
const hash = "ab".repeat(32);

test("the page runs a protocol of one paced block, and takes its pace and its numbers from the file", function () {
    assert.deepEqual(planPacedBlock({ document: six }), {
        ok: true,
        data: { blockId: "paced", inMs: 5000, outMs: 5000, totalMs: 300000, share: 25, spreads: 2, nearerThan: 7 }
    });
    const other = structuredClone(six);
    other.blocks[0] = { id: "slow", kind: "paced", seconds: 90, pacer: { inMs: 4000, outMs: 6000, given: "sight" } };
    other.faults = { share: 20, spreads: 3, nearerThan: 5 };
    assert.deepEqual(planPacedBlock({ document: other }).data,
        { blockId: "slow", inMs: 4000, outMs: 6000, totalMs: 90000, share: 20, spreads: 3, nearerThan: 5 });
});

test("a protocol the shared rules refuse, or one with a rest or more blocks, is not run in part", function () {
    assert.deepEqual(planPacedBlock({ document: threeBlocks }), { ok: false, reason: "not-one-paced-block" });
    const rest = structuredClone(six);
    rest.blocks = [{ id: "rest", kind: "rest", seconds: 60 }];
    assert.deepEqual(planPacedBlock({ document: rest }), { ok: false, reason: "not-one-paced-block" });
    const two = structuredClone(six);
    two.blocks.push({ id: "again", kind: "paced", seconds: 60, pacer: { inMs: 5000, outMs: 5000, given: "sight" } });
    assert.deepEqual(planPacedBlock({ document: two }), { ok: false, reason: "not-one-paced-block" });
    const wrong = structuredClone(six);
    wrong.blocks[0].pacer.inMs = 500;
    assert.deepEqual(planPacedBlock({ document: wrong }), { ok: false, reason: "refused" });
    for (const nothing of [null, undefined, {}, [], "protocol"]) {
        assert.deepEqual(planPacedBlock({ document: nothing }), { ok: false, reason: "refused" });
    }
});

test("a participant code and a session number are both there and right, or both empty", function () {
    function typed(participant, sessionNumber) {
        return describeSessionEntry({ participant: participant, sessionNumber: sessionNumber });
    }
    assert.deepEqual(typed("", ""), { state: "waiting", textKey: "pacer_session_none", values: {}, canStart: true, entry: null });
    assert.deepEqual(typed("  \u00a0\u200b", " "), { state: "waiting", textKey: "pacer_session_none", values: {}, canStart: true, entry: null });
    assert.deepEqual(typed(" P-014 ", " 3 "), {
        state: "ok", textKey: "pacer_session_ready", values: { participant: "P-014", number: 3 }, canStart: true,
        entry: { participant: "P-014", sessionNumber: 3 }
    });
    assert.deepEqual(typed("P 14", "1000").entry, { participant: "P 14", sessionNumber: 1000 });
    assert.deepEqual(typed("p", "1").entry, { participant: "p", sessionNumber: 1 });
    assert.deepEqual(typed("p", "007").entry, { participant: "p", sessionNumber: 7 });
    // A number and no code.
    for (const noCode of ["", "   ", "\u200b", "\u3000"]) {
        assert.deepEqual(typed(noCode, "2"), { state: "error", textKey: "pacer_session_no_code", values: {}, canStart: false, entry: null });
    }
    // A code and no number, or one that is not a whole number from 1 to 1000.
    for (const wrong of ["", "0", "1001", "1.5", "-1", "two", "1e2", "10000", "1 0", "+3", "0x10"]) {
        assert.deepEqual(typed("P-014", wrong), { state: "error", textKey: "pacer_session_bad_number", values: {}, canStart: false, entry: null },
            wrong);
    }
});

// A log as the page keeps it: a strap connected before the start, a
// breathing of 25 seconds that was stopped, and what came before and after.
function aLog(more) {
    const started = Object.assign({
        type: "pacer-started", t: 10000.5, inMs: 5000, outMs: 5000, totalMs: 300000, shape: "circle", motion: "linear",
        smallestScale: 0.3, strap: true, blockId: "paced", protocolId: "paced-breathing-six", protocolVersion: "0.1.0",
        protocolSHA256: "cd".repeat(32), participant: "P-014", sessionNumber: 3, sessionId: "6f1c2a4e-9b0d-4c3a-8e57-2d1f0a9b6c31"
    }, more);
    return [
        { type: "connecting", t: 2000, name: "A strap 0000" },
        { type: "connected", t: 4000, name: "A strap 0000", manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0", batteryPercent: 87 },
        { type: "packet", t: 9100, bytes: "10 40 00 04" },
        started,
        { type: "phase", t: 10001.5, phase: "in", breath: 1 },
        { type: "screen", t: 10006, kept: true },
        { type: "packet", t: 10100.25, bytes: "10 40 00 04" },
        { type: "packet", t: 11100, bytes: "10 40 00 04 10 04" },
        { type: "packet", t: 12100, bytes: "90 40" },
        { type: "packet", t: 13100, bytes: "10 40 F0 03" },
        { type: "phase", t: 15002.5, phase: "out", breath: 1 },
        { type: "visibility", t: 16000, state: "hidden" },
        { type: "visibility", t: 31000, state: "visible" },
        { type: "phase", t: 31004.5, phase: "in", breath: 3 },
        { type: "packet", t: 33100, bytes: "10 40 00 04" },
        { type: "screen", t: 34000.5, kept: false },
        { type: "pacer-ended", t: 35000.5, reason: "stopped" },
        { type: "packet", t: 35000.5, bytes: "10 40 00 04" },
        { type: "packet", t: 35100, bytes: "10 40 00 04" },
        { type: "screen", t: 35200, kept: false }
    ];
}
function built(entries) {
    return buildSession({
        entries: entries, timeOrigin: Date.UTC(2027, 0, 1, 9, 0, 0), protocol: { document: six, fileSHA256: hash },
        app: "biofeedback-web", appVersion: "0.1.0", userAgent: "a browser"
    });
}

test("the session file of a breathing is made from the log, counted from the start, and the shared rules accept it", function () {
    const made = built(aLog({}));
    assert.equal(made.ok, true);
    const session = made.session;
    assert.deepEqual(findSessionProblems(session), []);
    assert.deepEqual(Object.keys(session), ["format", "formatVersion", "id", "participant", "sessionNumber", "startedAt", "finishedAt",
        "protocol", "settings", "sensor", "environment", "connections", "packets", "events", "blocks"]);
    assert.equal(session.format, "open-tests/biofeedback-session");
    assert.equal(session.formatVersion, 1);
    assert.equal(session.id, "6f1c2a4e-9b0d-4c3a-8e57-2d1f0a9b6c31");
    assert.equal(session.participant, "P-014");
    assert.equal(session.sessionNumber, 3);
    assert.equal(session.startedAt, "2027-01-01T09:00:10.000Z");
    assert.equal(session.finishedAt, "2027-01-01T09:00:35.000Z");
    assert.deepEqual(session.protocol, { id: "paced-breathing-six", version: "0.1.0", fileSHA256: hash });
    assert.deepEqual(session.settings, {
        condition: six.condition, bodyPosition: six.bodyPosition, sessionsPrescribed: null, faults: six.faults, blocks: six.blocks
    });
    // What the strap says of itself, and not its name.
    assert.deepEqual(session.sensor, { manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0" });
    assert.ok(!JSON.stringify(session).includes("A strap 0000"));
    assert.deepEqual(session.environment, { app: "biofeedback-web", appVersion: "0.1.0", userAgent: "a browser" });
    // The connection was made before the start and held to the end.
    assert.deepEqual(session.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: null, batteryPercent: 87 }]);
    // The packets from the start to the end, and neither the one before nor the one after.
    assert.deepEqual(session.packets, [
        { atMs: 99.75, connection: 1, bytes: "10 40 00 04" },
        { atMs: 1099.5, connection: 1, bytes: "10 40 00 04 10 04" },
        { atMs: 2099.5, connection: 1, bytes: "90 40" },
        { atMs: 3099.5, connection: 1, bytes: "10 40 F0 03" },
        { atMs: 23099.5, connection: 1, bytes: "10 40 00 04" },
        // It arrived as the circle ended: the session's, and no block's.
        { atMs: 25000, connection: 1, bytes: "10 40 00 04" }
    ]);
    assert.deepEqual(session.events, [
        { atMs: 5.5, kind: "screen-kept" }, { atMs: 5999.5, kind: "hidden" }, { atMs: 20999.5, kind: "shown" },
        { atMs: 24000, kind: "screen-not-kept" }
    ]);
    assert.equal(session.blocks.length, 1);
    const block = session.blocks[0];
    assert.deepEqual([block.id, block.kind, block.startedAtMs, block.endedAtMs, block.ended], ["paced", "paced", 0, 25000, "stopped"]);
    // The phases that were drawn, the second breath not among them.
    assert.deepEqual(block.phases, [
        { breath: 1, phase: "in", drawnAtMs: 1 }, { breath: 1, phase: "out", drawnAtMs: 5002 }, { breath: 3, phase: "in", drawnAtMs: 21004 }
    ]);
    // The outcomes are those of the block's packets: five, one refused, which ends a run.
    assert.deepEqual(block.outcomes, measureBlock({
        packets: session.packets, startedAtMs: 0, endedAtMs: 25000, share: 25, spreads: 2, nearerThan: 7
    }).outcomes);
    assert.equal(block.outcomes.packets, 5);
    assert.equal(block.outcomes.refused, 1);
    assert.equal(block.outcomes.received, 5);
    assert.equal(block.outcomes.measures.runs, 2);
    // It is the same file once written and read back.
    assert.deepEqual(findSessionProblems(JSON.parse(JSON.stringify(session))), []);
});

test("a breathing that went on to its end, and one without a strap, have their session files", function () {
    const log = aLog({});
    log.find(function isEnd(entry) {
        return entry.type === "pacer-ended";
    }).reason = "finished";
    assert.equal(built(log).session.blocks[0].ended, "finished");

    // The block is named as the protocol names it.
    const other = structuredClone(six);
    other.blocks[0].id = "slow";
    const named = buildSession({
        entries: aLog({ blockId: "slow" }), timeOrigin: 0, protocol: { document: other, fileSHA256: hash },
        app: "biofeedback-web", appVersion: "0.1.0", userAgent: "a browser"
    });
    assert.equal(named.session.blocks[0].id, "slow");
    assert.deepEqual(findSessionProblems(named.session), []);

    const noStrap = aLog({ strap: false }).filter(function notOfTheStrap(entry) {
        return !["connecting", "connected", "packet"].includes(entry.type);
    });
    const made = built(noStrap);
    assert.equal(made.ok, true);
    assert.deepEqual(findSessionProblems(made.session), []);
    assert.deepEqual(made.session.connections, []);
    assert.deepEqual(made.session.packets, []);
    assert.deepEqual(made.session.sensor, { manufacturer: null, model: null, firmware: null });
    assert.equal(made.session.blocks[0].outcomes.packets, 0);
    assert.equal(made.session.blocks[0].outcomes.measures.sdnnMs, null);
});

test("a connection lost while the circle was shown ends there, and what the strap did not say is null", function () {
    const log = aLog({});
    const at = log.findIndex(function isHidden(entry) {
        return entry.type === "visibility";
    });
    log.splice(at, 0, { type: "lost", t: 15500 });
    // The packets after it came by no connection: the page does not guess one.
    assert.deepEqual(built(log), { ok: false, reason: "packet-without-connection" });

    const without = log.filter(function notLate(entry) {
        return entry.type !== "packet" || entry.t < 15500;
    });
    const made = built(without);
    assert.equal(made.ok, true);
    assert.deepEqual(findSessionProblems(made.session), []);
    assert.deepEqual(made.session.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: 5499.5, batteryPercent: 87 }]);

    // A connection lost after the end held to the end.
    const after = aLog({});
    after.push({ type: "lost", t: 36000 });
    assert.deepEqual(built(after).session.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: null, batteryPercent: 87 }]);

    // Lost and made again while the circle was shown: two connections,
    // each packet by its own, the second counted from the start as well.
    const again = log.slice();
    again.splice(at + 1, 0, { type: "connected", t: 15800, name: "A strap 0000", manufacturer: "Another", model: "Two", firmware: "2", batteryPercent: 80 });
    const twice = built(again);
    assert.equal(twice.ok, true);
    assert.deepEqual(findSessionProblems(twice.session), []);
    assert.deepEqual(twice.session.connections, [
        { number: 1, connectedAtMs: 0, lostAtMs: 5499.5, batteryPercent: 87 },
        { number: 2, connectedAtMs: 5799.5, lostAtMs: null, batteryPercent: 80 }
    ]);
    assert.deepEqual(twice.session.packets.map(function by(packet) {
        return packet.connection;
    }), [1, 1, 1, 1, 2, 2]);
    // What the sensor says of itself is what the first connection said.
    assert.equal(twice.session.sensor.model, "Strap One");
    assert.equal(twice.session.blocks[0].outcomes.measures.runs, 3);

    // A strap that was disconnected before the start is no connection of the session.
    const earlier = aLog({ strap: false }).filter(function noPacketInside(entry) {
        return entry.type !== "packet" || entry.t < 10000;
    });
    earlier.splice(3, 0, { type: "disconnected", t: 9500 });
    assert.deepEqual(built(earlier).session.connections, []);
    assert.deepEqual(built(earlier).session.sensor, { manufacturer: null, model: null, firmware: null });

    const silent = aLog({});
    Object.assign(silent[1], { manufacturer: null, model: undefined, firmware: 5, batteryPercent: 101 });
    const quiet = built(silent).session;
    assert.deepEqual(quiet.sensor, { manufacturer: null, model: null, firmware: null });
    assert.equal(quiet.connections[0].batteryPercent, null);
    assert.deepEqual(findSessionProblems(quiet), []);
});

test("of several breathings the session is the last one, and only when it is over", function () {
    const first = aLog({ participant: "P-001", sessionNumber: 1, sessionId: "00000000-0000-4000-8000-000000000001" });
    const second = aLog({}).slice(3).map(function later(entry) {
        return Object.assign({}, entry, { t: entry.t + 60000 });
    });
    const made = built(first.concat(second));
    assert.equal(made.ok, true);
    assert.equal(made.session.participant, "P-014");
    assert.equal(made.session.startedAt, "2027-01-01T09:01:10.000Z");
    assert.equal(made.session.packets.length, 6);
    assert.deepEqual(findSessionProblems(made.session), []);

    const going = first.concat(second.filter(function notTheEnd(entry) {
        return entry.type !== "pacer-ended";
    }));
    assert.deepEqual(built(going), { ok: false, reason: "not-ended" });
    assert.deepEqual(built([]), { ok: false, reason: "not-started" });
    assert.deepEqual(built(aLog({}).slice(0, 3)), { ok: false, reason: "not-started" });
});

test("without a participant code, a session number or an id there is no session file", function () {
    assert.deepEqual(built(aLog({ participant: null, sessionNumber: null, sessionId: null })), { ok: false, reason: "no-entry" });
    assert.deepEqual(built(aLog({ sessionNumber: null })), { ok: false, reason: "no-entry" });
    assert.deepEqual(built(aLog({ sessionId: null })), { ok: false, reason: "no-id" });
    // Numbers of the rules that the rules refuse give no session either.
    const wrong = structuredClone(six);
    wrong.faults.nearerThan = 0;
    assert.deepEqual(buildSession({
        entries: aLog({}), timeOrigin: 0, protocol: { document: wrong, fileSHA256: hash }, app: "a", appVersion: "1", userAgent: "b"
    }), { ok: false, reason: "nearer-than" });
});

test("what the page says of the session file, and whether it can be saved", function () {
    const none = { textKey: "pacer_session_file_none", values: {}, canSave: false };
    assert.deepEqual(describeSessionFile({ built: null }), none);
    assert.deepEqual(describeSessionFile({ built: { ok: false, reason: "no-entry" } }), none);
    const refused = { textKey: "pacer_session_file_refused", values: {}, canSave: false };
    for (const reason of ["no-id", "not-ended", "packet-without-connection", "refused", undefined]) {
        assert.deepEqual(describeSessionFile({ built: { ok: false, reason: reason } }), refused);
    }
    assert.deepEqual(describeSessionFile({ built: built(aLog({})) }),
        { textKey: "pacer_session_file_ready", values: { participant: "P-014", number: 3 }, canSave: true });
});
