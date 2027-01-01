"use strict";

// The session as it is read from the page's log: its blocks with what the
// shared rules give for each, what the page says of it at the end, what it
// makes of a participant code and a session number, and the session file,
// which the shared rules accept.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const findSessionProblems = require("frontend/src/features/findSessionProblems");
const measureBlock = require("frontend/src/features/measureBlock");
const planBlocks = require("frontend/pages/paced-breathing/src/features/planBlocks");
const readBreathing = require("frontend/pages/paced-breathing/src/features/readBreathing");
const describeSummary = require("frontend/pages/paced-breathing/src/features/describeSummary");
const describeSessionEntry = require("frontend/pages/paced-breathing/src/features/describeSessionEntry");
const buildSession = require("frontend/pages/paced-breathing/src/features/buildSession");
const describeSessionFile = require("frontend/pages/paced-breathing/src/features/describeSessionFile");

function read(...place) {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), ...place), "utf8"));
}
// Two examples of the shared repository: a paced block alone, of five
// minutes, and half a minute of rest, a minute paced and half a minute of rest.
const alone = read("tests", "shared", "examples", "paced-alone.json");
const short = read("tests", "shared", "examples", "a-short-session.json");
const hash = "ab".repeat(32);
const unknown = { textKey: "pacer_unknown", values: {} };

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

// The start of a session as the log holds it.
function startOf(document, more) {
    const plan = planBlocks({ document: document }).data;
    return Object.assign({
        type: "pacer-started", t: 10000.5, blocks: plan.blocks, totalMs: plan.totalMs, shape: "circle", motion: "linear",
        smallestScale: 0.3, strap: true, protocolId: document.id, protocolVersion: document.version,
        protocolSHA256: "cd".repeat(32), participant: "P-014", sessionNumber: 3, sessionId: "6f1c2a4e-9b0d-4c3a-8e57-2d1f0a9b6c31"
    }, more);
}
const connected = {
    type: "connected", t: 4000, name: "A strap 0000", manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0", batteryPercent: 87
};

// A log as the page keeps it, of the paced block alone: a strap connected
// before the start, 25 seconds that were stopped, and what came before and after.
function aLog(more) {
    return [
        { type: "connecting", t: 2000, name: "A strap 0000" },
        Object.assign({}, connected),
        { type: "packet", t: 9100, bytes: "10 40 00 04" },
        startOf(alone, more),
        { type: "block", t: 10001.5, number: 1, blockId: "paced", kind: "paced" },
        { type: "phase", t: 10001.5, phase: "in", breath: 1, blockId: "paced" },
        { type: "screen", t: 10006, kept: true },
        { type: "packet", t: 10100.25, bytes: "10 40 00 04" },
        { type: "packet", t: 11100, bytes: "10 40 00 04 10 04" },
        { type: "packet", t: 12100, bytes: "90 40" },
        { type: "packet", t: 13100, bytes: "10 40 F0 03" },
        { type: "phase", t: 15002.5, phase: "out", breath: 1, blockId: "paced" },
        { type: "visibility", t: 16000, state: "hidden" },
        { type: "visibility", t: 31000, state: "visible" },
        { type: "phase", t: 31004.5, phase: "in", breath: 3, blockId: "paced" },
        { type: "packet", t: 33100, bytes: "10 40 00 04" },
        { type: "screen", t: 34000.5, kept: false },
        { type: "pacer-ended", t: 35000.5, reason: "stopped" },
        { type: "packet", t: 35000.5, bytes: "10 40 00 04" },
        { type: "packet", t: 35100, bytes: "10 40 00 04" },
        { type: "screen", t: 35200, kept: false }
    ];
}

// The short session, run to its end: a rest with three packets, the paced
// minute with a packet as it begins and one that cannot be read, the strap
// lost twenty seconds into it, and a rest with nothing.
function shortLog(more) {
    return [
        Object.assign({}, connected),
        startOf(short, more),
        { type: "block", t: 10001, number: 1, blockId: "before", kind: "rest" },
        { type: "packet", t: 11000.5, bytes: "10 40 00 04" },
        { type: "packet", t: 12000.5, bytes: "10 40 00 04 10 04" },
        { type: "packet", t: 13000.5, bytes: "10 40 F0 03" },
        { type: "packet", t: 40000.5, bytes: "10 40 00 04" },
        { type: "block", t: 40001.5, number: 2, blockId: "paced", kind: "paced" },
        { type: "phase", t: 40001.5, phase: "in", breath: 1, blockId: "paced" },
        { type: "packet", t: 41000.5, bytes: "10 40 00 04" },
        { type: "packet", t: 42000.5, bytes: "90 40" },
        { type: "packet", t: 43000.5, bytes: "10 40 34 04" },
        { type: "phase", t: 45002.5, phase: "out", breath: 1, blockId: "paced" },
        { type: "phase", t: 50003.5, phase: "in", breath: 2, blockId: "paced" },
        { type: "lost", t: 60000.5 },
        { type: "block", t: 100002.5, number: 3, blockId: "after", kind: "rest" },
        { type: "pacer-ended", t: 130004, reason: "finished" }
    ];
}

function readOf(entries, document) {
    return readBreathing({ entries: entries, document: document });
}
function built(entries, document) {
    const protocol = document === undefined ? alone : document;
    return buildSession({
        read: readOf(entries, protocol), timeOrigin: Date.UTC(2027, 0, 1, 9, 0, 0), protocol: { document: protocol, fileSHA256: hash },
        app: "biofeedback-web", appVersion: "0.1.0", userAgent: "a browser"
    });
}

test("a session of three blocks is read from the log: each block at the protocol's times, with its own packets, phases and outcomes", function () {
    const session = readOf(shortLog({}), short);
    assert.equal(session.ok, true);
    assert.deepEqual(session.started, shortLog({})[1]);
    const data = session.data;
    assert.deepEqual([data.startT, data.endT, data.endedBy, data.connectionsLost], [10000.5, 130004, "finished", 1]);
    assert.deepEqual(data.sensor, { name: "A strap 0000", manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0" });
    assert.deepEqual(data.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: 50000, batteryPercent: 87 }]);
    assert.equal(data.packets.length, 7);
    assert.deepEqual(data.blocks.map(function times(block) {
        return [block.id, block.kind, block.startedAtMs, block.endedAtMs, block.ended];
    }), [["before", "rest", 0, 30000, "finished"], ["paced", "paced", 30000, 90000, "finished"], ["after", "rest", 90000, 120000, "finished"]]);
    // A rest has no phases, not an empty list of them.
    assert.deepEqual(data.blocks.map(function hasPhases(block) {
        return Object.hasOwn(block, "phases");
    }), [false, true, false]);
    assert.deepEqual(data.blocks[1].phases, [
        { breath: 1, phase: "in", drawnAtMs: 30001 }, { breath: 1, phase: "out", drawnAtMs: 35002 }, { breath: 2, phase: "in", drawnAtMs: 40003 }
    ]);
    // The packet that arrives as the rest ends is the paced block's.
    assert.deepEqual(data.blocks.map(function counts(block) {
        return [block.outcomes.packets, block.outcomes.refused, block.outcomes.received, block.outcomes.measures.runs];
    }), [[3, 0, 4, 1], [4, 1, 3, 2], [0, 0, 0, 0]]);
    for (const block of data.blocks) {
        assert.deepEqual(block.outcomes, measureBlock({
            packets: data.packets, startedAtMs: block.startedAtMs, endedAtMs: block.endedAtMs, share: 25, spreads: 2, nearerThan: 7
        }).outcomes, block.id);
    }
    // The numbers of the rules are the protocol's.
    const strict = structuredClone(short);
    strict.faults = { share: 1, spreads: 1, nearerThan: 7 };
    assert.equal(readOf(shortLog({}), strict).data.blocks[0].outcomes.markedCount > 0, true);
    assert.equal(data.blocks[0].outcomes.markedCount, 0);
});

test("a session that was stopped has the blocks it reached, and the one it was stopped in ends there", function () {
    function stoppedAt(t, reason) {
        const entries = shortLog({}).filter(function before(entry) {
            return (entry.t < t || entry.type === "pacer-started") && entry.type !== "pacer-ended";
        });
        entries.push({ type: "pacer-ended", t: t, reason: reason === undefined ? "stopped" : reason });
        return readOf(entries, short).data;
    }
    function blocksOf(data) {
        return data.blocks.map(function times(block) {
            return [block.id, block.startedAtMs, block.endedAtMs, block.ended];
        });
    }
    // In the paced block: the rest before it went on to its end, and no rest follows.
    const inPaced = stoppedAt(10000.5 + 45000);
    assert.deepEqual(blocksOf(inPaced), [["before", 0, 30000, "finished"], ["paced", 30000, 45000, "stopped"]]);
    assert.equal(inPaced.endedBy, "stopped");
    assert.equal(inPaced.blocks[1].phases.length, 3);
    assert.equal(inPaced.blocks[1].outcomes.packets, 4);
    // In the first rest, and at once.
    assert.deepEqual(blocksOf(stoppedAt(10000.5 + 12000)), [["before", 0, 12000, "stopped"]]);
    assert.equal(stoppedAt(10000.5 + 12000).blocks[0].outcomes.packets, 3);
    assert.equal(stoppedAt(10000.5 + 1500).blocks[0].outcomes.packets, 1);
    assert.deepEqual(blocksOf(stoppedAt(10000.5)), [["before", 0, 0, "stopped"]]);
    // As a block ends: that block ran its whole time, and the next was not begun.
    assert.deepEqual(blocksOf(stoppedAt(10000.5 + 30000)), [["before", 0, 30000, "finished"]]);
    assert.deepEqual(blocksOf(stoppedAt(10000.5 + 30000.5)), [["before", 0, 30000, "finished"], ["paced", 30000, 30000.5, "stopped"]]);
    // In the last rest.
    assert.deepEqual(blocksOf(stoppedAt(10000.5 + 119999)), [
        ["before", 0, 30000, "finished"], ["paced", 30000, 90000, "finished"], ["after", 90000, 119999, "stopped"]
    ]);
    // Stop pressed when the whole time was over, before the page had drawn it: the session went on to its end.
    const late = stoppedAt(10000.5 + 125000);
    assert.equal(late.endedBy, "finished");
    assert.deepEqual(blocksOf(late)[2], ["after", 90000, 120000, "finished"]);
    // Two paced blocks in a row: the breaths of each are its own, counted from 1 in each.
    const two = structuredClone(short);
    two.blocks[0] = { id: "first", kind: "paced", seconds: 30, pacer: { inMs: 5000, outMs: 5000, given: "sight" } };
    const twice = readOf([
        startOf(two, {}),
        { type: "phase", t: 10001.5, phase: "in", breath: 1, blockId: "first" },
        { type: "phase", t: 35002.5, phase: "out", breath: 3, blockId: "first" },
        { type: "phase", t: 40000.5, phase: "in", breath: 1, blockId: "paced" },
        { type: "phase", t: 45003.5, phase: "out", breath: 1, blockId: "paced" },
        { type: "pacer-ended", t: 50000.5, reason: "stopped" }
    ], two).data;
    assert.deepEqual(twice.blocks[0].phases, [{ breath: 1, phase: "in", drawnAtMs: 1 }, { breath: 3, phase: "out", drawnAtMs: 25002 }]);
    assert.deepEqual(twice.blocks[1].phases, [{ breath: 1, phase: "in", drawnAtMs: 30000 }, { breath: 1, phase: "out", drawnAtMs: 35003 }]);
    // A block ends when its time is over, however late the page says so.
    assert.deepEqual(blocksOf(stoppedAt(10000.5 + 300000, "finished"))[2], ["after", 90000, 120000, "finished"]);
});

test("what the page says once a session is over: the session, and each part with its own figures", function () {
    const said = describeSummary({ read: readOf(shortLog({}), short) });
    assert.deepEqual(said.ended, { textKey: "pacer_ended_finished", values: {} });
    assert.deepEqual(said.lost, { textKey: "pacer_count_value", values: { value: 1 } });
    assert.equal(said.parts.length, 3);
    assert.deepEqual(said.parts[0], {
        number: 1,
        title: { textKey: "pacer_block_rest_title", values: { number: 1 } },
        ended: { textKey: "pacer_ended_finished", values: {} },
        breaths: null,
        received: { textKey: "pacer_count_value", values: { value: 4 } },
        leftOut: { textKey: "pacer_left_out_value", values: { left: 0, received: 4, percent: 0 } },
        sdnn: { textKey: "pacer_ms_value", values: { value: 12.8 } },
        rmssd: { textKey: "pacer_ms_value", values: { value: 20.2 } },
        pnn50: { textKey: "pacer_percent_value", values: { value: 0 } },
        // The beats of the packets after the first, against the two seconds between the first and the last.
        clock: { textKey: "pacer_clock_value", values: { beats: 3, clock: 2 } }
    });
    assert.deepEqual(said.parts[1].title, { textKey: "pacer_block_paced_title", values: { number: 2 } });
    // Two breaths in were shown in the paced minute, and one breath out.
    assert.deepEqual(said.parts[1].breaths, { textKey: "pacer_count_value", values: { value: 2 } });
    assert.deepEqual(said.parts[1].received, { textKey: "pacer_count_value", values: { value: 3 } });
    // Two runs, of two beats and of one, the packet that could not be read between them:
    // the spread is of all three, and the one difference is within the first run.
    assert.deepEqual(said.parts[1].sdnn, { textKey: "pacer_ms_value", values: { value: 29.3 } });
    assert.deepEqual(said.parts[1].rmssd, { textKey: "pacer_ms_value", values: { value: 0 } });
    assert.deepEqual(said.parts[1].clock, { textKey: "pacer_clock_value", values: { beats: 2.1, clock: 3 } });
    // No beat received is a fact worth saying; of no beat no measure is.
    assert.deepEqual(said.parts[2], {
        number: 3,
        title: { textKey: "pacer_block_rest_title", values: { number: 3 } },
        ended: { textKey: "pacer_ended_finished", values: {} },
        breaths: null,
        received: { textKey: "pacer_count_value", values: { value: 0 } },
        leftOut: unknown, sdnn: unknown, rmssd: unknown, pnn50: unknown, clock: unknown
    });
    // A session that was stopped says so, and so does the part it was stopped in.
    const stopped = describeSummary({ read: readOf(aLog({}), alone) });
    assert.deepEqual(stopped.ended, { textKey: "pacer_ended_stopped", values: {} });
    assert.deepEqual(stopped.lost.values, { value: 0 });
    assert.equal(stopped.parts.length, 1);
    assert.deepEqual(stopped.parts[0].ended, { textKey: "pacer_ended_stopped", values: {} });
    assert.deepEqual(stopped.parts[0].breaths.values, { value: 2 });
    // Stopped in the paced minute: the rest before it went on to its end.
    const entries = shortLog({}).filter(function before(entry) {
        return entry.t < 55000.5;
    });
    entries.push({ type: "pacer-ended", t: 55000.5, reason: "stopped" });
    const inPaced = describeSummary({ read: readOf(entries, short) });
    assert.deepEqual([inPaced.ended.textKey, inPaced.parts.length], ["pacer_ended_stopped", 2]);
    assert.deepEqual([inPaced.parts[0].ended.textKey, inPaced.parts[1].ended.textKey], ["pacer_ended_finished", "pacer_ended_stopped"]);
    // A log that could not be read: nothing is said as if it were known.
    assert.deepEqual(describeSummary({ read: { ok: false, reason: "not-ended", started: null } }), { ended: unknown, lost: unknown, parts: [] });
});

// The paced block alone with the beats given, one packet a second.
function withBeats(rows) {
    const entries = [Object.assign({}, connected), startOf(alone, {})];
    rows.forEach(function packet(intervals, place) {
        const bytes = ["10", "40"];
        for (const interval of intervals) {
            bytes.push((interval % 256).toString(16).padStart(2, "0").toUpperCase(), Math.floor(interval / 256).toString(16).padStart(2, "0").toUpperCase());
        }
        entries.push({ type: "packet", t: 11000 + place * 1000, bytes: bytes.join(" ") });
    });
    entries.push({ type: "pacer-ended", t: 10000.5 + 300001, reason: "finished" });
    return describeSummary({ read: readOf(entries, alone) }).parts[0];
}

test("the figures of a part are rounded for the eye, and an unknown figure is not shown as zero", function () {
    // One beat: counted, and no measure can be taken from it.
    const one = withBeats([[1024]]);
    assert.deepEqual(one.received.values, { value: 1 });
    assert.deepEqual(one.leftOut, { textKey: "pacer_left_out_value", values: { left: 0, received: 1, percent: 0 } });
    assert.deepEqual([one.sdnn, one.rmssd, one.pnn50], [unknown, unknown, unknown]);
    // One packet has no time on the clock to hold its beats against.
    assert.deepEqual(one.clock, unknown);

    // Three beats, as the sensor check measures them.
    const three = withBeats([[1024], [1076, 1024]]);
    assert.deepEqual(three.sdnn, { textKey: "pacer_ms_value", values: { value: 29.3 } });
    assert.deepEqual(three.rmssd, { textKey: "pacer_ms_value", values: { value: 50.8 } });
    assert.deepEqual(three.pnn50, { textKey: "pacer_percent_value", values: { value: 66.7 } });
    // The beats of the second packet against the second between the two, to a tenth of a second.
    assert.deepEqual(three.clock, { textKey: "pacer_clock_value", values: { beats: 2.1, clock: 1 } });

    // A missed beat among eleven is left out and said, rounded to a tenth.
    const missed = withBeats([[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]]);
    assert.deepEqual(missed.leftOut.values, { left: 1, received: 11, percent: 9.1 });
    assert.deepEqual(missed.sdnn, { textKey: "pacer_ms_value", values: { value: 0 } });

    // Two missed beats with two beats between them: the two are marked, and
    // what is said is how many were left out, with those between.
    const close = withBeats([[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]]);
    assert.deepEqual(close.leftOut.values, { left: 4, received: 14, percent: 28.6 });

    // Packets with no beat: received nought, and nothing else known.
    const none = withBeats([[], []]);
    assert.deepEqual(none.received.values, { value: 0 });
    assert.deepEqual([none.leftOut, none.sdnn, none.clock], [unknown, unknown, unknown]);
});

test("the session file of the paced block alone is made from the log, counted from the start, and the shared rules accept it", function () {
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
    // The hash is the one of the file the page was handed, not what the log noted.
    assert.deepEqual(session.protocol, { id: "example-paced-alone", version: "1", fileSHA256: hash });
    assert.deepEqual(session.settings, {
        condition: alone.condition, bodyPosition: alone.bodyPosition, sessionsPrescribed: null, faults: alone.faults, blocks: alone.blocks
    });
    // The name the strap announces itself by, and what it says of itself.
    assert.deepEqual(session.sensor, { name: "A strap 0000", manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0" });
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
        // It arrived as the session ended: the session's, and no block's.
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
    assert.equal(block.outcomes.packets, 5);
    assert.equal(block.outcomes.refused, 1);
    assert.equal(block.outcomes.received, 5);
    assert.equal(block.outcomes.measures.runs, 2);
    // It is the same file once written and read back.
    assert.deepEqual(findSessionProblems(JSON.parse(JSON.stringify(session))), []);
});

test("the session file of three blocks holds what was read of the log, and the shared rules accept it", function () {
    const made = built(shortLog({}), short);
    assert.equal(made.ok, true);
    const session = made.session;
    assert.deepEqual(findSessionProblems(session), []);
    const data = readOf(shortLog({}), short).data;
    assert.deepEqual([session.sensor, session.connections, session.packets, session.events, session.blocks],
        [data.sensor, data.connections, data.packets, data.events, data.blocks]);
    assert.deepEqual(session.protocol, { id: "example-a-short-session", version: "1", fileSHA256: hash });
    assert.deepEqual(session.settings.blocks, short.blocks);
    assert.equal(session.startedAt, "2027-01-01T09:00:10.000Z");
    // The session ended when the page said so, a moment after the last block's time was over.
    assert.equal(session.finishedAt, "2027-01-01T09:02:10.004Z");
    assert.equal(session.blocks[2].endedAtMs, 120000);
    // Stopped anywhere, the shared rules accept what is written.
    for (const elapsed of [0, 12000, 30000, 30000.5, 45000, 90000, 119999, 125000]) {
        const entries = shortLog({}).filter(function before(entry) {
            return (entry.t < 10000.5 + elapsed || entry.type === "pacer-started") && entry.type !== "pacer-ended";
        });
        entries.push({ type: "pacer-ended", t: 10000.5 + elapsed, reason: "stopped" });
        const stopped = built(entries, short);
        assert.equal(stopped.ok, true, String(elapsed));
        assert.deepEqual(findSessionProblems(stopped.session), [], String(elapsed));
    }
});

test("a session without a strap, and one the strap said nothing in, have their session files", function () {
    const noStrap = aLog({ strap: false }).filter(function notOfTheStrap(entry) {
        return !["connecting", "connected", "packet"].includes(entry.type);
    });
    const made = built(noStrap);
    assert.equal(made.ok, true);
    assert.deepEqual(findSessionProblems(made.session), []);
    assert.deepEqual(made.session.connections, []);
    assert.deepEqual(made.session.packets, []);
    assert.deepEqual(made.session.sensor, { name: null, manufacturer: null, model: null, firmware: null });
    assert.equal(made.session.blocks[0].outcomes.packets, 0);
    assert.equal(made.session.blocks[0].outcomes.measures.sdnnMs, null);

    const silent = aLog({});
    Object.assign(silent[1], { name: null, manufacturer: null, model: undefined, firmware: 5, batteryPercent: 101 });
    const quiet = built(silent).session;
    assert.deepEqual(quiet.sensor, { name: null, manufacturer: null, model: null, firmware: null });
    assert.equal(quiet.connections[0].batteryPercent, null);
    assert.deepEqual(findSessionProblems(quiet), []);
});

test("a connection lost while a session ran ends there, and one made again is another", function () {
    const log = aLog({});
    const at = log.findIndex(function isHidden(entry) {
        return entry.type === "visibility";
    });
    log.splice(at, 0, { type: "lost", t: 15500 });
    // The packets after it came by no connection: the page does not guess one.
    assert.deepEqual(readOf(log, alone), { ok: false, reason: "packet-without-connection", started: log[3] });
    assert.deepEqual(built(log), { ok: false, reason: "packet-without-connection" });

    const without = log.filter(function notLate(entry) {
        return entry.type !== "packet" || entry.t < 15500;
    });
    const made = built(without);
    assert.equal(made.ok, true);
    assert.deepEqual(findSessionProblems(made.session), []);
    assert.deepEqual(made.session.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: 5499.5, batteryPercent: 87 }]);
    assert.equal(readOf(without, alone).data.connectionsLost, 1);

    // A connection lost after the end held to the end, and is not counted as lost.
    const after = aLog({});
    after.push({ type: "lost", t: 36000 });
    assert.deepEqual(built(after).session.connections, [{ number: 1, connectedAtMs: 0, lostAtMs: null, batteryPercent: 87 }]);
    assert.equal(readOf(after, alone).data.connectionsLost, 0);

    // Lost and made again while the session ran: two connections, each
    // packet by its own, the second counted from the start as well.
    const again = log.slice();
    again.splice(at + 1, 0, { type: "connected", t: 15800, name: "Another 1111", manufacturer: "Another", model: "Two", firmware: "2", batteryPercent: 80 });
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
    assert.deepEqual(twice.session.sensor, { name: "A strap 0000", manufacturer: "Example Sensors", model: "Strap One", firmware: "1.0.0" });
    assert.equal(twice.session.blocks[0].outcomes.measures.runs, 3);

    // A strap that was disconnected before the start is no connection of the session.
    const earlier = aLog({ strap: false }).filter(function noPacketInside(entry) {
        return entry.type !== "packet" || entry.t < 10000;
    });
    earlier.splice(3, 0, { type: "disconnected", t: 9500 });
    assert.deepEqual(built(earlier).session.connections, []);
    assert.deepEqual(built(earlier).session.sensor, { name: null, manufacturer: null, model: null, firmware: null });
});

test("of several sessions in the log the one read is the last, and only when it is over", function () {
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
    assert.equal(readOf(going, alone).started.participant, "P-014");
    assert.deepEqual(readOf([], alone), { ok: false, reason: "not-started", started: null });
    assert.deepEqual(built([]), { ok: false, reason: "not-started" });
    assert.deepEqual(built(aLog({}).slice(0, 3)), { ok: false, reason: "not-started" });
});

test("without a participant code, a session number or an id there is no session file", function () {
    assert.deepEqual(built(aLog({ participant: null, sessionNumber: null, sessionId: null })), { ok: false, reason: "no-entry" });
    assert.deepEqual(built(aLog({ sessionNumber: null })), { ok: false, reason: "no-entry" });
    assert.deepEqual(built(aLog({ participant: null })), { ok: false, reason: "no-entry" });
    assert.deepEqual(built(aLog({ sessionId: null })), { ok: false, reason: "no-id" });
    // Whose session it is comes first: with no code, no file was asked for, whatever else is wrong.
    const log = aLog({ participant: null, sessionNumber: null, sessionId: null });
    log.splice(5, 0, { type: "lost", t: 10050 });
    assert.deepEqual(built(log), { ok: false, reason: "no-entry" });
    // A protocol the shared rules refuse gives no session either.
    const wrong = structuredClone(alone);
    wrong.faults.nearerThan = 0;
    assert.deepEqual(readOf(aLog({}), wrong).reason, "refused");
    assert.deepEqual(built(aLog({}), wrong), { ok: false, reason: "refused" });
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
