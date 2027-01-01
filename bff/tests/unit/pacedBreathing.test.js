"use strict";

// The rules of the paced breathing that need no browser: what the page
// runs of a protocol, which block a session is in and where the circle is
// at a moment, what the page says, what can be pressed, and the log.

const test = require("node:test");
const assert = require("node:assert/strict");

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const pacerAt = require("frontend/pages/paced-breathing/src/features/pacerAt");
const isNewPhase = require("frontend/pages/paced-breathing/src/features/isNewPhase");
const describePacer = require("frontend/pages/paced-breathing/src/features/describePacer");
const planBlocks = require("frontend/pages/paced-breathing/src/features/planBlocks");
const blockAt = require("frontend/pages/paced-breathing/src/features/blockAt");
const describeParts = require("frontend/pages/paced-breathing/src/features/describeParts");
const describeStrap = require("frontend/pages/paced-breathing/src/features/describeStrap");
const buildLog = require("frontend/pages/paced-breathing/src/features/buildLog");
const holdScreen = require("frontend/pages/paced-breathing/src/services/holdScreen");
const releaseScreen = require("frontend/pages/paced-breathing/src/services/releaseScreen");
const pageContext = require("frontend/pages/paced-breathing/context");

// The pace decided on 30 December 2026.
const decided = { inMs: 5000, outMs: 5000, totalMs: 300000, smallestScale: 0.3 };

function at(elapsedMs, more) {
    return pacerAt(Object.assign({ elapsedMs: elapsedMs }, decided, more));
}

function read(...place) {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), ...place), "utf8"));
}
// The protocol the page comes with, and three examples of the shared repository.
const six = read("protocols", "paced-breathing-six.json");
const alone = read("tests", "shared", "examples", "paced-alone.json");
const short = read("tests", "shared", "examples", "a-short-session.json");
const longerOut = read("tests", "shared", "examples", "rest-paced-rest.json");

function near(value, expected) {
    assert.ok(Math.abs(value - expected) < 1e-9, value + " is not " + expected);
}

test("the page starts with no plan of its own: the protocol file says what is run", function () {
    assert.equal(pageContext.protocol, null);
    assert.equal(pageContext.plan, null);
    assert.equal(pageContext.read, null);
    assert.equal(pageContext.built, null);
    assert.equal(pageContext.smallestScale, 0.3);
    assert.equal(pageContext.stage, "setup");
    assert.equal(pageContext.shownBlock, 0);
});

test("the page runs the blocks of a protocol one after the other, with their times and the numbers of the rules", function () {
    assert.deepEqual(planBlocks({ document: six }), {
        ok: true,
        data: {
            blocks: [
                { id: "before", kind: "rest", startMs: 0, endMs: 300000, inMs: null, outMs: null },
                { id: "paced", kind: "paced", startMs: 300000, endMs: 600000, inMs: 5000, outMs: 5000 },
                { id: "after", kind: "rest", startMs: 600000, endMs: 900000, inMs: null, outMs: null }
            ],
            totalMs: 900000, share: 25, spreads: 2, nearerThan: 7
        }
    });
    assert.deepEqual(planBlocks({ document: alone }).data, {
        blocks: [{ id: "paced", kind: "paced", startMs: 0, endMs: 300000, inMs: 5000, outMs: 5000 }],
        totalMs: 300000, share: 25, spreads: 2, nearerThan: 7
    });
    const other = structuredClone(longerOut);
    other.blocks[0].seconds = 45;
    other.faults = { share: 20, spreads: 3, nearerThan: 5 };
    const planned = planBlocks({ document: other }).data;
    assert.deepEqual(planned.blocks[1], { id: "paced", kind: "paced", startMs: 45000, endMs: 345000, inMs: 4000, outMs: 6000 });
    assert.deepEqual([planned.totalMs, planned.share, planned.spreads, planned.nearerThan], [645000, 20, 3, 5]);
    // Two paced blocks in a row, and a rest alone, are sessions too.
    const two = structuredClone(alone);
    two.blocks.push({ id: "again", kind: "paced", seconds: 60, pacer: { inMs: 4000, outMs: 4000, given: "sight" } });
    assert.deepEqual(planBlocks({ document: two }).data.blocks[1], { id: "again", kind: "paced", startMs: 300000, endMs: 360000, inMs: 4000, outMs: 4000 });
    const rest = structuredClone(alone);
    rest.blocks = [{ id: "rest", kind: "rest", seconds: 60 }];
    assert.deepEqual(planBlocks({ document: rest }).data.blocks, [{ id: "rest", kind: "rest", startMs: 0, endMs: 60000, inMs: null, outMs: null }]);
});

test("a protocol the shared rules refuse is not run, in whole or in part", function () {
    const wrong = structuredClone(six);
    wrong.blocks[1].pacer.inMs = 500;
    assert.deepEqual(planBlocks({ document: wrong }), { ok: false, reason: "refused" });
    const feedback = structuredClone(six);
    feedback.condition = "feedback";
    assert.deepEqual(planBlocks({ document: feedback }), { ok: false, reason: "refused" });
    for (const nothing of [null, undefined, {}, [], "protocol"]) {
        assert.deepEqual(planBlocks({ document: nothing }), { ok: false, reason: "refused" });
    }
});

test("where a session is at a moment: the block, what is left of it, and the pacer in a paced block", function () {
    const blocks = planBlocks({ document: short }).data.blocks;
    function where(elapsedMs) {
        return blockAt({ elapsedMs: elapsedMs, blocks: blocks, smallestScale: 0.3 });
    }
    assert.deepEqual(where(0), { ok: true, ended: false, number: 1, count: 3, id: "before", kind: "rest", leftMs: 30000, pacer: null });
    assert.deepEqual(where(29999.5), { ok: true, ended: false, number: 1, count: 3, id: "before", kind: "rest", leftMs: 0.5, pacer: null });
    // The moment a block ends is the first of the next, and the breaths are counted from there.
    const first = where(30000);
    assert.deepEqual([first.number, first.id, first.kind, first.leftMs], [2, "paced", "paced", 60000]);
    assert.deepEqual(first.pacer, { ok: true, ended: false, breath: 1, phase: "in", part: 0, scale: 0.3, leftMs: 60000 });
    const later = where(30000 + 17500);
    assert.deepEqual([later.pacer.breath, later.pacer.phase, later.leftMs], [2, "out", 42500]);
    near(later.pacer.part, 0.5);
    near(later.pacer.scale, 0.65);
    assert.equal(where(89999).pacer.breath, 6);
    assert.deepEqual(where(90000), { ok: true, ended: false, number: 3, count: 3, id: "after", kind: "rest", leftMs: 30000, pacer: null });
    assert.equal(where(119999.9).number, 3);
    const over = { ok: true, ended: true, number: null, count: 3, id: null, kind: null, leftMs: 0, pacer: null };
    assert.deepEqual(where(120000), over);
    assert.deepEqual(where(5000000), over);
    // One block: the pacer is the whole session.
    const one = blockAt({ elapsedMs: 7500, blocks: planBlocks({ document: alone }).data.blocks, smallestScale: 0.3 });
    assert.deepEqual([one.number, one.count, one.leftMs, one.pacer.phase], [1, 1, 292500, "out"]);
    assert.deepEqual(one.pacer, at(7500));
    // Nothing is given a default.
    for (const wrong of [undefined, null, -1, NaN, "0"]) {
        assert.deepEqual(blockAt({ elapsedMs: wrong, blocks: blocks, smallestScale: 0.3 }), { ok: false, reason: "elapsedMs" });
    }
    for (const wrong of [undefined, null, [], "blocks"]) {
        assert.deepEqual(blockAt({ elapsedMs: 0, blocks: wrong, smallestScale: 0.3 }), { ok: false, reason: "blocks" });
    }
    assert.deepEqual(blockAt({ elapsedMs: 30000, blocks: blocks, smallestScale: 1 }), { ok: false, reason: "smallestScale" });
    assert.equal(blockAt({ elapsedMs: 0, blocks: blocks, smallestScale: 1 }).ok, true);
});

test("the circle grows while breathing in and shrinks while breathing out, with no pause", function () {
    assert.deepEqual(at(0), { ok: true, ended: false, breath: 1, phase: "in", part: 0, scale: 0.3, leftMs: 300000 });
    const half = at(2500);
    assert.equal(half.phase, "in");
    near(half.part, 0.5);
    near(half.scale, 0.65);
    // The last moment of the breath in, and the first of the breath out.
    assert.equal(at(4999.9).phase, "in");
    near(at(4999.9).scale, 0.3 + 0.7 * 0.99998);
    assert.deepEqual(at(5000), { ok: true, ended: false, breath: 1, phase: "out", part: 0, scale: 1, leftMs: 295000 });
    near(at(7500).scale, 0.65);
    near(at(7500).part, 0.5);
    assert.equal(at(9999.9).breath, 1);
    assert.equal(at(9999.9).phase, "out");
    // The next breath begins where the one before ends.
    assert.deepEqual(at(10000), { ok: true, ended: false, breath: 2, phase: "in", part: 0, scale: 0.3, leftMs: 290000 });
    assert.equal(at(295000).breath, 30);
    assert.equal(at(295000).phase, "out");
    assert.equal(at(299999).breath, 30);
});

test("the circle's width goes with the time in a straight line", function () {
    // Equal steps of time are equal steps of width, in and out.
    for (const from of [0, 5000]) {
        const steps = [];
        for (let ms = 0; ms < 5000; ms += 500) {
            steps.push(at(from + ms + 500 - 0.001).scale - at(from + ms).scale);
        }
        for (const step of steps) {
            near(step / steps[0], 1);
        }
        assert.ok(from === 0 ? steps[0] > 0 : steps[0] < 0);
    }
    // The smallest width is the caller's: with none the circle goes down to nothing.
    near(at(2500, { smallestScale: 0 }).scale, 0.5);
    assert.equal(at(0, { smallestScale: 0 }).scale, 0);
    near(at(2500, { smallestScale: 0.5 }).scale, 0.75);
});

test("a time in that is not the time out", function () {
    const uneven = { inMs: 4000, outMs: 6000 };
    assert.equal(at(3999, uneven).phase, "in");
    near(at(2000, uneven).scale, 0.65);
    assert.equal(at(4000, uneven).phase, "out");
    assert.equal(at(4000, uneven).scale, 1);
    near(at(7000, uneven).part, 0.5);
    near(at(7000, uneven).scale, 0.65);
    // A breath is the time in and the time out together, not twice the time in.
    assert.equal(at(9000, uneven).breath, 1);
    assert.equal(at(9000, uneven).phase, "out");
    assert.equal(at(10000, uneven).breath, 2);
    // Another pace: 4.5 breaths a minute.
    assert.equal(at(13334, { inMs: 6667, outMs: 6667 }).breath, 2);
    assert.equal(at(13333, { inMs: 6667, outMs: 6667 }).breath, 1);
});

test("the breathing is over when the whole time is, also in the middle of a breath", function () {
    const over = { ok: true, ended: true, breath: null, phase: null, part: 0, scale: 0.3, leftMs: 0 };
    assert.deepEqual(at(300000), over);
    assert.deepEqual(at(300000.5), over);
    assert.deepEqual(at(Infinity), over);
    assert.equal(at(299999.9).ended, false);
    near(at(299999.9).leftMs, 0.1);
    // A whole time that is not a number of whole breaths ends inside one.
    assert.equal(at(12000, { totalMs: 12500 }).phase, "in");
    assert.equal(at(12000, { totalMs: 12500 }).breath, 2);
    assert.equal(at(12500, { totalMs: 12500 }).ended, true);
});

test("a time that is missing or is not one is refused, never given a default", function () {
    for (const name of ["inMs", "outMs", "totalMs"]) {
        for (const value of [undefined, null, 0, -5000, 4999.5, "5000", NaN, Infinity]) {
            assert.deepEqual(at(0, { [name]: value }), { ok: false, reason: name }, name + " " + String(value));
        }
    }
    for (const value of [undefined, null, -0.1, 1, 1.5, "0.3", NaN]) {
        assert.deepEqual(at(0, { smallestScale: value }), { ok: false, reason: "smallestScale" }, String(value));
    }
    for (const value of [undefined, null, -1, "0", NaN]) {
        assert.deepEqual(at(value), { ok: false, reason: "elapsedMs" }, String(value));
    }
    // The first that is not right is the one named.
    assert.deepEqual(pacerAt({}), { ok: false, reason: "inMs" });
    assert.deepEqual(pacerAt({ inMs: 5000 }), { ok: false, reason: "outMs" });
    assert.deepEqual(pacerAt({ inMs: 5000, outMs: 5000 }), { ok: false, reason: "totalMs" });
    assert.deepEqual(pacerAt({ inMs: 5000, outMs: 5000, totalMs: 300000 }), { ok: false, reason: "smallestScale" });
});

test("a phase is new when the breath or the phase is another one", function () {
    assert.equal(isNewPhase(null, { breath: 1, phase: "in" }), true);
    assert.equal(isNewPhase({ breath: 1, phase: "in" }, { breath: 1, phase: "in" }), false);
    assert.equal(isNewPhase({ breath: 1, phase: "in" }, { breath: 1, phase: "out" }), true);
    assert.equal(isNewPhase({ breath: 1, phase: "out" }, { breath: 2, phase: "out" }), true);
    assert.equal(isNewPhase({ breath: 1, phase: "in" }, { breath: 2, phase: "in" }), true);
});

test("what the page says while a session runs", function () {
    const threeParts = planBlocks({ document: six }).data.blocks;
    function said(elapsedMs, more) {
        return describePacer(Object.assign({
            at: blockAt({ elapsedMs: elapsedMs, blocks: threeParts, smallestScale: 0.3 }), connectionState: "connected", startedWithStrap: true
        }, more));
    }
    // A rest: the word, what to do, which part it is and what is left of it.
    assert.deepEqual(said(0), {
        word: { textKey: "pacer_word_rest", values: {} },
        left: { textKey: "pacer_left_value", values: { time: "5:00" } },
        part: { textKey: "pacer_part_value", values: { number: 1, count: 3 } },
        hint: { textKey: "pacer_rest_hint", values: {} },
        notice: null
    });
    // The paced part: breathe in, breathe out, and no hint.
    assert.deepEqual(said(300000), {
        word: { textKey: "pacer_word_in", values: {} },
        left: { textKey: "pacer_left_value", values: { time: "5:00" } },
        part: { textKey: "pacer_part_value", values: { number: 2, count: 3 } },
        hint: null,
        notice: null
    });
    assert.equal(said(305000).word.textKey, "pacer_word_out");
    assert.equal(said(600000).word.textKey, "pacer_word_rest");
    assert.deepEqual(said(600000).part.values, { number: 3, count: 3 });
    // The time left is of the part, counted down in whole seconds, the seconds in two figures.
    assert.equal(said(1).left.values.time, "5:00");
    assert.equal(said(1000).left.values.time, "4:59");
    assert.equal(said(2500).left.values.time, "4:58");
    assert.equal(said(240000).left.values.time, "1:00");
    assert.equal(said(240001).left.values.time, "1:00");
    assert.equal(said(241000).left.values.time, "0:59");
    assert.equal(said(299999).left.values.time, "0:01");
    assert.equal(said(300000 + 291000).left.values.time, "0:09");
    assert.equal(said(899999).left.values.time, "0:01");
    // A session of one part does not say which part it is.
    const onePart = describePacer({
        at: blockAt({ elapsedMs: 0, blocks: planBlocks({ document: alone }).data.blocks, smallestScale: 0.3 }),
        connectionState: "connected", startedWithStrap: true
    });
    assert.deepEqual([onePart.part, onePart.hint, onePart.word.textKey], [null, null, "pacer_word_in"]);
    // A strap that was recording and is not any more is said; no strap from the start is not.
    for (const state of ["lost", "closed", "failed", "idle"]) {
        assert.deepEqual(said(0, { connectionState: state }).notice, { textKey: "pacer_strap_lost_breathing", values: {} }, state);
        assert.equal(said(0, { connectionState: state, startedWithStrap: false }).notice, null, state);
    }
    assert.equal(said(0, { startedWithStrap: false }).notice, null);
});

test("the parts of the session as the page says them before the start", function () {
    assert.deepEqual(describeParts({ plan: planBlocks({ document: six }).data }), {
        total: { textKey: "pacer_settings_value", values: { minutes: 15 } },
        parts: [
            { textKey: "pacer_part_rest", values: { minutes: 5 } },
            { textKey: "pacer_part_paced", values: { minutes: 5, pace: 6, in: 5, out: 5 } },
            { textKey: "pacer_part_rest", values: { minutes: 5 } }
        ]
    });
    assert.deepEqual(describeParts({ plan: planBlocks({ document: short }).data }), {
        total: { textKey: "pacer_settings_value", values: { minutes: 2 } },
        parts: [
            { textKey: "pacer_part_rest", values: { minutes: 0.5 } },
            { textKey: "pacer_part_paced", values: { minutes: 1, pace: 6, in: 5, out: 5 } },
            { textKey: "pacer_part_rest", values: { minutes: 0.5 } }
        ]
    });
    assert.deepEqual(describeParts({ plan: planBlocks({ document: longerOut }).data }).parts[1].values, { minutes: 5, pace: 6, in: 4, out: 6 });
    // Numbers that do not come out even are rounded to a tenth.
    const odd = structuredClone(alone);
    odd.blocks[0] = { id: "paced", kind: "paced", seconds: 100, pacer: { inMs: 6667, outMs: 6667, given: "sight" } };
    assert.deepEqual(describeParts({ plan: planBlocks({ document: odd }).data }), {
        total: { textKey: "pacer_settings_value", values: { minutes: 1.7 } },
        parts: [{ textKey: "pacer_part_paced", values: { minutes: 1.7, pace: 4.5, in: 6.7, out: 6.7 } }]
    });
    // Without a protocol the page can run there is nothing to say of it.
    assert.deepEqual(describeParts({ plan: null }), { total: { textKey: "pacer_protocol_refused", values: {} }, parts: [] });
});

test("what can be pressed in each state of the strap and each stage of the page", function () {
    function said(stage, state, more) {
        return describeStrap(Object.assign({
            stage: stage, state: state, failure: null, name: null, browserReady: true, protocolReady: true, entryReady: true
        }, more));
    }
    // canConnect, connectAgain, canDisconnect, canStart
    const expected = {
        idle: [true, false, false, true], choosing: [false, false, false, false], connecting: [false, false, true, false],
        connected: [false, false, true, true], lost: [true, true, false, true], closed: [true, false, false, true],
        failed: [true, false, false, true]
    };
    for (const state of Object.keys(expected)) {
        const now = said("setup", state, {});
        assert.deepEqual([now.canConnect, now.connectAgain, now.canDisconnect, now.canStart], expected[state], state);
        // In a browser that cannot reach a strap none is connected, and the circle can still be followed.
        const unable = said("setup", state, { browserReady: false });
        assert.equal(unable.canConnect, false, state);
        assert.equal(unable.canStart, expected[state][3], state);
        // Nothing is started without a protocol the page can run, or with a
        // participant code or a session number half typed; a strap can
        // still be connected.
        for (const missing of [{ protocolReady: false }, { entryReady: false }, { protocolReady: undefined }, { entryReady: undefined }]) {
            const held = said("setup", state, missing);
            assert.equal(held.canStart, false, state);
            assert.equal(held.canConnect, expected[state][0], state);
        }
        // While the circle is shown, and after it, nothing of the strap can be pressed.
        for (const stage of ["breathing", "done", "nonsense", undefined]) {
            const later = said(stage, state, {});
            assert.deepEqual([later.canConnect, later.canDisconnect, later.canStart], [false, false, false], state + " " + stage);
            assert.equal(later.connectAgain, expected[state][1]);
        }
    }
    assert.deepEqual(said("setup", "connected", { name: "Polar H10 12345678" }).values, { name: "Polar H10 12345678" });
    assert.equal(said("setup", "connected", { name: "Polar H10 12345678" }).textKey, "pacer_strap_connected");
    assert.equal(said("setup", "connected", {}).textKey, "pacer_strap_connected_unnamed");
    assert.equal(said("setup", "connected", {}).state, "ok");
    assert.equal(said("setup", "idle", {}).textKey, "pacer_strap_idle");
    assert.equal(said("setup", "idle", {}).state, "waiting");
    assert.equal(said("setup", "choosing", {}).textKey, "pacer_strap_choosing");
    assert.equal(said("setup", "connecting", {}).textKey, "pacer_strap_connecting");
    assert.equal(said("setup", "lost", {}).textKey, "pacer_strap_lost");
    assert.equal(said("setup", "lost", {}).state, "error");
    assert.equal(said("setup", "closed", {}).textKey, "pacer_strap_closed");
    assert.equal(said("setup", "nonsense", {}).textKey, "pacer_strap_idle");
    assert.equal(said("setup", "failed", {}).state, "error");
    assert.equal(said("setup", "failed", { failure: "CHOOSER_CLOSED" }).textKey, "pacer_failed_chooser");
    assert.equal(said("setup", "failed", { failure: "BLUETOOTH_NOT_ALLOWED" }).textKey, "pacer_failed_not_allowed");
    assert.equal(said("setup", "failed", { failure: "NOT_A_HEART_RATE_SENSOR" }).textKey, "pacer_failed_no_service");
    assert.equal(said("setup", "failed", { failure: "SENSOR_NOT_REACHED" }).textKey, "pacer_failed_not_reached");
    assert.equal(said("setup", "failed", { failure: "toString" }).textKey, "pacer_failed_not_reached");
});

test("the log is one JSON object a line, the first saying what the file is", function () {
    const entries = [
        {
            type: "pacer-started", t: 1000, blocks: planBlocks({ document: alone }).data.blocks, totalMs: 300000,
            shape: "circle", motion: "linear", smallestScale: 0.3, strap: true
        },
        { type: "block", t: 1000.2, number: 1, blockId: "paced", kind: "paced" },
        { type: "phase", t: 1000.2, phase: "in", breath: 1, blockId: "paced" },
        { type: "packet", t: 1500, bytes: "10 3C 00 04" },
        { type: "phase", t: 6000.4, phase: "out", breath: 1, blockId: "paced" },
        { type: "pacer-ended", t: 7000, reason: "stopped" }
    ];
    const text = buildLog({ openedAt: "2026-12-30T20:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0", entries: entries });
    assert.ok(text.endsWith("\n"));
    const lines = text.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    assert.deepEqual(lines[0], {
        format: "open-tests/biofeedback-paced-breathing-log", formatVersion: 2,
        openedAt: "2026-12-30T20:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0"
    });
    assert.deepEqual(lines.slice(1), entries);
    // With nothing in it the file still says what it is.
    assert.equal(buildLog({ openedAt: "x", userAgent: "y", appVersion: "z", entries: [] }).trimEnd().split("\n").length, 1);
});

test("the screen is kept on where the browser can, and the breathing goes on where it cannot", async function () {
    const before = Object.getOwnPropertyDescriptor(globalThis.navigator, "wakeLock");
    function browserWith(wakeLock) {
        Object.defineProperty(globalThis.navigator, "wakeLock", { value: wakeLock, configurable: true });
    }
    try {
        const asked = [];
        let released = 0;
        const hold = {
            release: async function release() {
                released += 1;
            }
        };
        browserWith({
            request: async function request(what) {
                asked.push(what);
                return hold;
            }
        });
        const held = await holdScreen();
        assert.deepEqual(held, { ok: true, data: { hold: hold } });
        assert.deepEqual(asked, ["screen"]);
        assert.deepEqual(await releaseScreen({ hold: held.data.hold }), { ok: true, data: {} });
        assert.equal(released, 1);

        // A browser that will not now (the page is hidden, the battery is low).
        browserWith({
            request: async function request() {
                throw new Error("NotAllowedError");
            }
        });
        assert.deepEqual(await holdScreen(), { ok: false, message: "SCREEN_NOT_KEPT", errors: [] });
        // A browser that has no such thing.
        browserWith(undefined);
        assert.deepEqual(await holdScreen(), { ok: false, message: "SCREEN_NOT_KEPT", errors: [] });
        // A hold that cannot be given back does not stop the page.
        assert.deepEqual(await releaseScreen({ hold: { release: async function release() {
            throw new Error("gone");
        } } }), { ok: false, message: "SCREEN_NOT_LET_GO", errors: [] });
        assert.deepEqual(await releaseScreen({ hold: null }), { ok: false, message: "SCREEN_NOT_LET_GO", errors: [] });
    } finally {
        if (before === undefined) {
            delete globalThis.navigator.wakeLock;
        } else {
            Object.defineProperty(globalThis.navigator, "wakeLock", before);
        }
    }
});
