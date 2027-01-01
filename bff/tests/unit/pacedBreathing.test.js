"use strict";

// The rules of the paced breathing that need no browser: where the circle
// is at a moment, what the page says, what can be pressed, and the log.

const test = require("node:test");
const assert = require("node:assert/strict");

const measureRuns = require("frontend/src/features/measureRuns");
const pacerAt = require("frontend/pages/paced-breathing/src/features/pacerAt");
const isNewPhase = require("frontend/pages/paced-breathing/src/features/isNewPhase");
const describePacer = require("frontend/pages/paced-breathing/src/features/describePacer");
const describeSettings = require("frontend/pages/paced-breathing/src/features/describeSettings");
const describeStrap = require("frontend/pages/paced-breathing/src/features/describeStrap");
const describeSummary = require("frontend/pages/paced-breathing/src/features/describeSummary");
const buildLog = require("frontend/pages/paced-breathing/src/features/buildLog");
const holdScreen = require("frontend/pages/paced-breathing/src/services/holdScreen");
const releaseScreen = require("frontend/pages/paced-breathing/src/services/releaseScreen");
const pageContext = require("frontend/pages/paced-breathing/context");

// The pace decided on 30 December 2026.
const decided = { inMs: 5000, outMs: 5000, totalMs: 300000, smallestScale: 0.3 };

function at(elapsedMs, more) {
    return pacerAt(Object.assign({ elapsedMs: elapsedMs }, decided, more));
}

function near(value, expected) {
    assert.ok(Math.abs(value - expected) < 1e-9, value + " is not " + expected);
}

test("the page starts with no pace and no number of its own: the protocol file says them", function () {
    assert.deepEqual([pageContext.inMs, pageContext.outMs, pageContext.totalMs], [null, null, null]);
    assert.deepEqual([pageContext.share, pageContext.spreads, pageContext.nearerThan], [null, null, null]);
    assert.equal(pageContext.protocol, null);
    assert.equal(pageContext.protocolReady, false);
    assert.equal(pageContext.smallestScale, 0.3);
    assert.equal(pageContext.stage, "setup");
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

test("what the page says while the circle is shown", function () {
    function said(elapsedMs, more) {
        return describePacer(Object.assign({ at: at(elapsedMs), connectionState: "connected", startedWithStrap: true }, more));
    }
    assert.deepEqual(said(0), {
        word: { textKey: "pacer_word_in", values: {} },
        left: { textKey: "pacer_left_value", values: { time: "5:00" } },
        notice: null
    });
    assert.equal(said(5000).word.textKey, "pacer_word_out");
    // The time left is counted down in whole seconds, the seconds in two figures.
    assert.equal(said(1).left.values.time, "5:00");
    assert.equal(said(1000).left.values.time, "4:59");
    assert.equal(said(2500).left.values.time, "4:58");
    assert.equal(said(240000).left.values.time, "1:00");
    assert.equal(said(240001).left.values.time, "1:00");
    assert.equal(said(241000).left.values.time, "0:59");
    assert.equal(said(291000).left.values.time, "0:09");
    assert.equal(said(299999).left.values.time, "0:01");
    // A strap that was recording and is not any more is said; no strap from the start is not.
    for (const state of ["lost", "closed", "failed", "idle"]) {
        assert.deepEqual(said(0, { connectionState: state }).notice, { textKey: "pacer_strap_lost_breathing", values: {} }, state);
        assert.equal(said(0, { connectionState: state, startedWithStrap: false }).notice, null, state);
    }
    assert.equal(said(0, { startedWithStrap: false }).notice, null);
});

test("the pace as the page says it", function () {
    const ready = { ready: true };
    assert.deepEqual(describeSettings(Object.assign({}, ready, decided)), { textKey: "pacer_settings_value", values: { pace: 6, in: 5, out: 5, minutes: 5 } });
    assert.deepEqual(describeSettings({ ready: true, inMs: 4000, outMs: 6000, totalMs: 600000 }).values, { pace: 6, in: 4, out: 6, minutes: 10 });
    assert.deepEqual(describeSettings({ ready: true, inMs: 4500, outMs: 4500, totalMs: 90000 }).values, { pace: 6.7, in: 4.5, out: 4.5, minutes: 1.5 });
    assert.deepEqual(describeSettings({ ready: true, inMs: 6667, outMs: 6667, totalMs: 300000 }).values, { pace: 4.5, in: 6.7, out: 6.7, minutes: 5 });
    // Without a protocol the page can run there is no pace to say.
    for (const notReady of [false, undefined, "true"]) {
        assert.deepEqual(describeSettings({ ready: notReady, inMs: null, outMs: null, totalMs: null }), { textKey: "pacer_protocol_refused", values: {} });
    }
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

test("what the page says once the breathing is over, and that an unknown figure is not shown as zero", function () {
    const unknown = { textKey: "pacer_unknown", values: {} };
    function said(runs, more) {
        return describeSummary(Object.assign({
            endedBy: "finished", breathsShown: 30, connectionsLost: 0,
            measured: measureRuns({ runs: runs, share: 25, spreads: 2, nearerThan: 7 }),
            clock: { clockMs: null, beatsMs: null }
        }, more));
    }

    // Without a strap: the breathing is told, and of the heart nothing but that no beat came.
    assert.deepEqual(said([]), {
        ended: { textKey: "pacer_ended_finished", values: {} },
        breaths: { textKey: "pacer_count_value", values: { value: 30 } },
        lost: { textKey: "pacer_count_value", values: { value: 0 } },
        clock: unknown,
        received: { textKey: "pacer_count_value", values: { value: 0 } },
        leftOut: unknown, sdnn: unknown, rmssd: unknown, pnn50: unknown
    });
    // The beats against the clock, to a tenth of a second, whatever the
    // measures are; a clock of nothing is a figure, not an unknown one.
    assert.deepEqual(said([], { clock: { clockMs: 299345.6, beatsMs: 298951.171875 } }).clock,
        { textKey: "pacer_clock_value", values: { beats: 299, clock: 299.3 } });
    assert.deepEqual(said([], { clock: { clockMs: 0, beatsMs: 1050 } }).clock,
        { textKey: "pacer_clock_value", values: { beats: 1.1, clock: 0 } });
    assert.deepEqual(said([[1024, 1024, 1024]], { clock: { clockMs: null, beatsMs: null } }).clock, unknown);
    assert.equal(said([], { endedBy: "stopped" }).ended.textKey, "pacer_ended_stopped");
    assert.equal(said([], { breathsShown: 3 }).breaths.values.value, 3);
    assert.equal(said([], { connectionsLost: 2 }).lost.values.value, 2);

    // One beat: counted, and no measure can be taken from it.
    const one = said([[1024]]);
    assert.deepEqual(one.received.values, { value: 1 });
    assert.deepEqual(one.leftOut, { textKey: "pacer_left_out_value", values: { left: 0, received: 1, percent: 0 } });
    assert.deepEqual([one.sdnn, one.rmssd, one.pnn50], [unknown, unknown, unknown]);

    // Three beats, as the sensor check measures them.
    const three = said([[1024, 1076, 1024]]);
    assert.deepEqual(three.sdnn, { textKey: "pacer_ms_value", values: { value: 29.3 } });
    assert.deepEqual(three.rmssd, { textKey: "pacer_ms_value", values: { value: 50.8 } });
    assert.deepEqual(three.pnn50, { textKey: "pacer_percent_value", values: { value: 66.7 } });

    // A missed beat among eleven is left out and said, rounded to a tenth.
    const missed = said([[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]]);
    assert.deepEqual(missed.leftOut.values, { left: 1, received: 11, percent: 9.1 });
    assert.deepEqual(missed.sdnn, { textKey: "pacer_ms_value", values: { value: 0 } });

    // Two missed beats with two beats between them: the two are marked, and
    // what is said is how many were left out, with those between.
    const close = said([[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]]);
    assert.deepEqual(close.leftOut.values, { left: 4, received: 14, percent: 28.6 });

    // Numbers the rules do not take: nothing of the heart is said.
    const refused = said([[1024, 1076, 1024]], { measured: measureRuns({ runs: [[1024, 1076, 1024]], share: 0, spreads: 2, nearerThan: 7 }) });
    assert.deepEqual([refused.received, refused.leftOut, refused.sdnn, refused.rmssd, refused.pnn50], [unknown, unknown, unknown, unknown, unknown]);
    assert.equal(refused.breaths.values.value, 30);
});

test("the log is one JSON object a line, the first saying what the file is", function () {
    const entries = [
        { type: "pacer-started", t: 1000, inMs: 5000, outMs: 5000, totalMs: 300000, shape: "circle", motion: "linear", smallestScale: 0.3, strap: true },
        { type: "phase", t: 1000.2, phase: "in", breath: 1 },
        { type: "packet", t: 1500, bytes: "10 3C 00 04" },
        { type: "phase", t: 6000.4, phase: "out", breath: 1 },
        { type: "pacer-ended", t: 7000, reason: "stopped" }
    ];
    const text = buildLog({ openedAt: "2026-12-30T20:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0", entries: entries });
    assert.ok(text.endsWith("\n"));
    const lines = text.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    assert.deepEqual(lines[0], {
        format: "open-tests/biofeedback-paced-breathing-log", formatVersion: 1,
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
