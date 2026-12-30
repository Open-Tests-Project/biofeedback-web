"use strict";

// The measures the sensor check shows: how the times between beats are
// kept in runs as packets come, what the two shared rules make of them one
// after the other, and what the page says of it. No browser is needed.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const markIntervals = require("frontend/src/features/markIntervals");
const measureIntervals = require("frontend/src/features/measureIntervals");
const addPacketToRuns = require("frontend/pages/sensor-check/src/features/addPacketToRuns");
const endRun = require("frontend/pages/sensor-check/src/features/endRun");
const measureRuns = require("frontend/pages/sensor-check/src/features/measureRuns");
const describeMeasures = require("frontend/pages/sensor-check/src/features/describeMeasures");
const context = require("frontend/pages/sensor-check/context");

const shared = path.resolve(process.cwd(), "tests", "shared");
const markCases = JSON.parse(fs.readFileSync(path.resolve(shared, "interval-mark-cases.json"), "utf8")).cases;
const paceCases = JSON.parse(fs.readFileSync(path.resolve(shared, "pace-mark-cases.json"), "utf8")).cases;
const closeCases = JSON.parse(fs.readFileSync(path.resolve(shared, "close-mark-cases.json"), "utf8")).cases;
const recordingCases = JSON.parse(fs.readFileSync(path.resolve(shared, "recording-measure-cases.json"), "utf8")).cases;

// The runs after packets given as bytes; "break" ends the run, as a lost
// connection does.
function runsOf(packets) {
    const runs = [];
    for (const one of packets) {
        if (one === "break") {
            endRun(runs);
        } else {
            addPacketToRuns({ runs: runs, parsed: parseHeartRatePacket(one) });
        }
    }
    return runs;
}

const UNKNOWN = { textKey: "sensor_unknown", values: {} };

test("the times between beats are kept as sent, one run while nothing is left out", function () {
    const runs = runsOf([
        [0x10, 60, 0x00, 0x04],                 // 1024
        [0x10, 60],                             // no beat in this packet
        [0x00, 60],                             // no interval announced
        [0x10, 60, 0x34, 0x04, 0x00, 0x04],     // 1076 and 1024, the older first
        [0x16, 60, 0xDE, 0x03]                  // 990, with the contact flags set
    ]);
    assert.deepEqual(runs, [[1024, 1076, 1024, 990]]);
});

test("a packet that cannot be read, and a lost connection, end the run", function () {
    assert.deepEqual(runsOf([
        [0x10, 60, 0x00, 0x04],
        [0x20, 72],                             // not readable
        [0x10, 60, 0x34, 0x04],
        "break",
        [0x10, 60, 0xDE, 0x03]
    ]), [[1024], [1076], [990]]);
});

test("a run is not ended twice, and nothing is ended before the first beat", function () {
    assert.deepEqual(runsOf(["break", [0x20, 72], "break"]), []);
    assert.deepEqual(runsOf([[0x10, 60, 0x00, 0x04], "break", [0x20, 72], "break", [], "break"]), [[1024], []]);
    assert.deepEqual(runsOf([[0x10, 60, 0x00, 0x04], "break", "break", [0x10, 60, 0x00, 0x04]]), [[1024], [1024]]);
    // A packet with no beat neither ends a run nor starts one.
    assert.deepEqual(runsOf([[0x10, 60], [0x00, 60]]), []);
    assert.deepEqual(runsOf([[0x10, 60], [0x10, 60, 0x00, 0x04], [0x10, 60], [0x10, 60, 0x00, 0x04]]), [[1024, 1024]]);
});

test("adding and ending give back the runs they were given", function () {
    const runs = [];
    assert.equal(addPacketToRuns({ runs: runs, parsed: parseHeartRatePacket([0x10, 60, 0x00, 0x04]) }), runs);
    assert.equal(addPacketToRuns({ runs: runs, parsed: parseHeartRatePacket([0x20, 72]) }), runs);
    assert.equal(endRun(runs), runs);
});

test("nothing received gives no measure, which is not a measure of 0", function () {
    for (const runs of [[], [[]], [[], []]]) {
        assert.deepEqual(measureRuns({ runs: runs, share: 25, spreads: 2, nearerThan: 7 }), {
            ok: true, received: 0, markedCount: 0, markedPercent: null, leftOutCount: 0, leftOutPercent: null,
            measures: { sdnnMs: null, rmssdMs: null, differencesOver50: 0, pnn50: null, intervals: 0, differences: 0, runs: 0 }
        });
    }
});

test("a missed beat among steady ones is marked and left out, and nothing is taken across it", function () {
    const steady = [1024, 1024, 1024, 1024, 1024];
    const measured = measureRuns({ runs: [steady.concat([2048], steady)], share: 25, spreads: 2, nearerThan: 7 });
    assert.deepEqual(measured, {
        ok: true, received: 11, markedCount: 1, markedPercent: 100 / 11, leftOutCount: 1, leftOutPercent: 100 / 11,
        measures: { sdnnMs: 0, rmssdMs: 0, differencesOver50: 0, pnn50: 0, intervals: 10, differences: 8, runs: 2 }
    });
});

test("the marks of every run are counted, and what each leaves is measured together", function () {
    const steady = [1024, 1024, 1024, 1024, 1024];
    const measured = measureRuns({ runs: [steady.concat([2048], steady), steady.concat([512, 512], steady)], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(measured.received, 23);
    assert.equal(measured.markedCount, 3);
    assert.equal(measured.markedPercent, 300 / 23);
    assert.equal(measured.leftOutCount, 3);
    assert.deepEqual(measured.measures, {
        sdnnMs: 0, rmssdMs: 0, differencesOver50: 0, pnn50: 0, intervals: 20, differences: 16, runs: 4
    });
});

test("what lies between two close marks is left out with them, and counted apart from the marks", function () {
    const steady = [1024, 1024, 1024, 1024, 1024];
    const close = steady.concat([2048, 1024, 1024, 1024, 2048], steady);
    const measured = measureRuns({ runs: [close, steady.concat([2048], steady)], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(measured.received, 26);
    assert.equal(measured.markedCount, 3);
    assert.equal(measured.leftOutCount, 6);
    assert.equal(measured.markedPercent, 300 / 26);
    assert.equal(measured.leftOutPercent, 600 / 26);
    assert.deepEqual(measured.measures, {
        sdnnMs: 0, rmssdMs: 0, differencesOver50: 0, pnn50: 0, intervals: 20, differences: 16, runs: 4
    });
    // With another number the three between the marks stay, as a run of their own.
    const apart = measureRuns({ runs: [close], share: 25, spreads: 2, nearerThan: 3 });
    assert.equal(apart.leftOutCount, 2);
    assert.equal(apart.measures.intervals, 13);
    assert.equal(apart.measures.runs, 3);
});

test("what is far from the pace around it is marked, where the rule on faults sees nothing", function () {
    // A strap off the skin: three intervals of many seconds in a row. Each
    // is near the middle of its five neighbours, and far from the pace.
    const beats = new Array(20).fill(1024);
    const off = beats.concat([9000, 10000, 9500], beats);
    const measured = measureRuns({ runs: [off], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(measured.received, 43);
    assert.equal(measured.markedCount, 3);
    assert.equal(measured.leftOutCount, 3);
    assert.deepEqual(measured.measures, {
        sdnnMs: 0, rmssdMs: 0, differencesOver50: 0, pnn50: 0, intervals: 40, differences: 38, runs: 2
    });
    // The pace is that of the interval's own run: the same three with
    // their beats in another run are a run of three alike.
    const apart = measureRuns({ runs: [beats, [9000, 10000, 9500], beats], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(apart.markedCount, 0);
    assert.equal(apart.measures.intervals, 43);
});

test("every shared run with its marks by the pace: the counts are the shared repository's, with its share and its spreads", function () {
    for (const one of paceCases) {
        const measured = measureRuns({
            runs: [one.intervals],
            share: one.share === undefined ? 25 : one.share,
            spreads: one.spreads === undefined ? 2 : one.spreads,
            nearerThan: 1
        });
        assert.equal(measured.markedCount, one.gives.markedCount, one.name);
        assert.equal(measured.markedPercent, one.gives.markedPercent, one.name);
        assert.equal(measured.measures.runs, one.gives.runs.length, one.name);
    }
});

test("two marks are not close across the end of a run", function () {
    // A missed beat at the end of one connection and one at the start of
    // the next: the beats beside them stay.
    const measured = measureRuns({ runs: [[1024, 1024, 1024, 1024, 2048, 1024], [1024, 2048, 1024, 1024, 1024, 1024]], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(measured.markedCount, 2);
    assert.equal(measured.leftOutCount, 2);
    assert.equal(measured.measures.intervals, 10);
    assert.equal(measured.measures.runs, 4);
});

test("an interval is judged against its own run, not against the run before", function () {
    // Sent in one run, the last interval is twice the middle of its
    // neighbours and is marked. After a lost connection it is a run of its
    // own, and there is nothing to hold it against.
    const together = measureRuns({ runs: [[1000, 1000, 1000, 1000, 2000]], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(together.markedCount, 1);
    assert.equal(together.measures.intervals, 4);
    const apart = measureRuns({ runs: [[1000, 1000, 1000, 1000], [2000]], share: 25, spreads: 2, nearerThan: 7 });
    assert.equal(apart.markedCount, 0);
    assert.equal(apart.measures.intervals, 5);
    assert.equal(apart.measures.runs, 2);
    assert.equal(apart.measures.differences, 3);
    assert.equal(apart.measures.rmssdMs, 0);
    assert.ok(apart.measures.sdnnMs > 400);
});

test("one run with no fault gives what the rule for one run gives", function () {
    const run = [1024, 1076, 1024, 990, 1010, 1060, 1001];
    const measured = measureRuns({ runs: [run], share: 25, spreads: 2, nearerThan: 7 });
    const alone = measureIntervals(run);
    assert.equal(measured.markedCount, 0);
    assert.equal(measured.markedPercent, 0);
    for (const name of Object.keys(alone)) {
        assert.equal(measured.measures[name], alone[name], name);
    }
});

test("every shared run of intervals with marks: the counts are the shared repository's, with its share", function () {
    for (const one of markCases) {
        const share = one.share === undefined ? 25 : one.share;
        // With the number 1 nothing but the marks is left out, and the
        // runs are those of the rule on faults.
        const measured = measureRuns({ runs: [one.intervals], share: share, spreads: 2, nearerThan: 1 });
        assert.equal(measured.ok, true, one.name);
        assert.equal(measured.received, one.intervals.length, one.name);
        assert.equal(measured.markedCount, one.gives.markedCount, one.name);
        assert.equal(measured.markedPercent, one.gives.markedPercent, one.name);
        assert.equal(measured.leftOutCount, one.gives.markedCount, one.name);
        assert.equal(measured.measures.intervals, one.intervals.length - one.gives.markedCount, one.name);
        assert.equal(measured.measures.runs, one.gives.runs.length, one.name);
    }
});

test("every shared run with what is left out: the counts are the shared repository's, with its share and its number", function () {
    for (const one of closeCases) {
        const measured = measureRuns({
            runs: [one.intervals],
            share: one.share === undefined ? 25 : one.share,
            spreads: one.spreads === undefined ? 2 : one.spreads,
            nearerThan: one.nearerThan === undefined ? 7 : one.nearerThan
        });
        assert.equal(measured.markedCount, one.gives.markedCount, one.name);
        assert.equal(measured.leftOutCount, one.gives.leftOutCount, one.name);
        assert.equal(measured.leftOutPercent, one.gives.leftOutPercent, one.name);
        assert.equal(measured.measures.intervals, one.intervals.length - one.gives.leftOutCount, one.name);
        assert.equal(measured.measures.runs, one.gives.runs.length, one.name);
    }
});

test("every shared recording without a fault in it gives the shared repository's measures", function () {
    // The runs of a shared recording, sent as the runs of a connection. A
    // recording where the rule on faults would mark something is left to
    // the test above: its measures are those of other runs.
    let held = 0;
    for (const one of recordingCases) {
        const clean = one.runs.every(function noMark(run) {
            return markIntervals(run, 25).markedCount === 0;
        });
        if (!clean) {
            continue;
        }
        held += 1;
        const measured = measureRuns({ runs: one.runs, share: 25, spreads: 2, nearerThan: 7 });
        for (const name of ["differencesOver50", "intervals", "differences", "runs"]) {
            assert.equal(measured.measures[name], one.gives[name], one.name + ", " + name);
        }
        for (const name of ["sdnnMs", "rmssdMs", "pnn50"]) {
            const written = one.gives[name];
            const found = measured.measures[name];
            if (written === null || written === 0) {
                assert.equal(found, written, one.name + ", " + name);
            } else {
                assert.ok(Math.abs(found - written) <= 1e-9 * Math.abs(written), one.name + ", " + name);
            }
        }
    }
    assert.ok(held >= 15, "only " + held + " recordings without a fault");
});

test("a share or a number that is not one is refused, also when nothing was received", function () {
    for (const share of [undefined, null, 0, -25, 25.5, "25", NaN]) {
        assert.deepEqual(measureRuns({ runs: [], share: share, spreads: 2, nearerThan: 7 }), { ok: false, reason: "share" });
        assert.deepEqual(measureRuns({ runs: [[1024, 1024, 2048]], share: share, spreads: 2, nearerThan: 7 }), { ok: false, reason: "share" });
    }
    for (const spreads of [undefined, null, 0, -2, 1.5, "2", NaN]) {
        assert.deepEqual(measureRuns({ runs: [], share: 25, spreads: spreads, nearerThan: 7 }), { ok: false, reason: "spreads" });
        assert.deepEqual(measureRuns({ runs: [[1024, 1024, 2048]], share: 25, spreads: spreads, nearerThan: 7 }), { ok: false, reason: "spreads" });
    }
    assert.deepEqual(measureRuns({ runs: [], share: 0, spreads: 0, nearerThan: 0 }), { ok: false, reason: "share" });
    assert.deepEqual(measureRuns({ runs: [], share: 25, spreads: 0, nearerThan: 0 }), { ok: false, reason: "spreads" });
    for (const nearerThan of [undefined, null, 0, -7, 6.5, "7", NaN]) {
        assert.deepEqual(measureRuns({ runs: [], share: 25, spreads: 2, nearerThan: nearerThan }), { ok: false, reason: "nearer-than" });
        assert.deepEqual(measureRuns({ runs: [[1024, 1024, 2048]], share: 25, spreads: 2, nearerThan: nearerThan }), { ok: false, reason: "nearer-than" });
    }
});

test("the share changes what is marked", function () {
    const runs = [[1000, 1000, 1000, 1200, 1000, 1000, 1000]];
    assert.equal(measureRuns({ runs: runs, share: 25, spreads: 2, nearerThan: 7 }).markedCount, 0);
    assert.equal(measureRuns({ runs: runs, share: 15, spreads: 2, nearerThan: 7 }).markedCount, 1);
});

test("measuring changes no run", function () {
    const runs = [[1024, 1024, 1024, 2048, 1024, 1024, 1024], [], [990]];
    measureRuns({ runs: runs, share: 25, spreads: 2, nearerThan: 7 });
    assert.deepEqual(runs, [[1024, 1024, 1024, 2048, 1024, 1024, 1024], [], [990]]);
});

test("what the page says of the measures, rounded to a tenth", function () {
    const lines = describeMeasures({ measured: measureRuns({ runs: [[1024, 1076, 1024]], share: 25, spreads: 2, nearerThan: 7 }), share: 25, spreads: 2, nearerThan: 7 });
    assert.deepEqual(lines, {
        marked: { textKey: "sensor_marked_value", values: { marked: 0, received: 3, percent: 0 } },
        leftOut: { textKey: "sensor_marked_value", values: { marked: 0, received: 3, percent: 0 } },
        sdnn: { textKey: "sensor_ms_value", values: { value: 29.3 } },
        rmssd: { textKey: "sensor_ms_value", values: { value: 50.8 } },
        pnn50: { textKey: "sensor_percent_value", values: { value: 66.7 } },
        from: { textKey: "sensor_measured_from_value", values: { intervals: 3, differences: 2, runs: 1 } },
        note: { textKey: "sensor_measures_note", values: { share: 25, spreads: 2, nearer: 7 } }
    });
    const marked = describeMeasures({
        measured: measureRuns({ runs: [[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]], share: 20, spreads: 2, nearerThan: 7 }),
        share: 20,
        spreads: 2,
        nearerThan: 7
    });
    assert.deepEqual(marked.marked, { textKey: "sensor_marked_value", values: { marked: 1, received: 11, percent: 9.1 } });
    assert.deepEqual(marked.sdnn, { textKey: "sensor_ms_value", values: { value: 0 } });
    assert.deepEqual(marked.from, { textKey: "sensor_measured_from_value", values: { intervals: 10, differences: 8, runs: 2 } });
    assert.deepEqual(marked.note, { textKey: "sensor_measures_note", values: { share: 20, spreads: 2, nearer: 7 } });
    // What is left out is said apart from what is marked.
    const close = describeMeasures({
        measured: measureRuns({ runs: [[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024, 1024, 1024]], share: 25, spreads: 2, nearerThan: 5 }),
        share: 25,
        spreads: 2,
        nearerThan: 5
    });
    assert.deepEqual(close.marked, { textKey: "sensor_marked_value", values: { marked: 2, received: 16, percent: 12.5 } });
    assert.deepEqual(close.leftOut, { textKey: "sensor_marked_value", values: { marked: 4, received: 16, percent: 25 } });
    assert.deepEqual(close.note, { textKey: "sensor_measures_note", values: { share: 25, spreads: 2, nearer: 5 } });
    // The note says the numbers it was given, each in its place.
    assert.deepEqual(describeMeasures({
        measured: measureRuns({ runs: [], share: 30, spreads: 3, nearerThan: 4 }),
        share: 30,
        spreads: 3,
        nearerThan: 4
    }).note, { textKey: "sensor_measures_note", values: { share: 30, spreads: 3, nearer: 4 } });
    // Rounded to a tenth as the marks are: 5 of 15.
    const third = describeMeasures({
        measured: measureRuns({ runs: [[1024, 1024, 1024, 1024, 1024, 2048, 1024, 1024, 1024, 2048, 1024, 1024, 1024, 1024, 1024]], share: 25, spreads: 2, nearerThan: 7 }),
        share: 25,
        spreads: 2,
        nearerThan: 7
    });
    assert.deepEqual(third.marked, { textKey: "sensor_marked_value", values: { marked: 2, received: 15, percent: 13.3 } });
    assert.deepEqual(third.leftOut, { textKey: "sensor_marked_value", values: { marked: 5, received: 15, percent: 33.3 } });
});

test("a measure there is none of is shown as not known, never as zero", function () {
    // Nothing received.
    assert.deepEqual(describeMeasures({ measured: measureRuns({ runs: [], share: 25, spreads: 2, nearerThan: 7 }), share: 25, spreads: 2, nearerThan: 7 }), {
        marked: UNKNOWN, leftOut: UNKNOWN, sdnn: UNKNOWN, rmssd: UNKNOWN, pnn50: UNKNOWN, from: UNKNOWN,
        note: { textKey: "sensor_measures_note", values: { share: 25, spreads: 2, nearer: 7 } }
    });
    // One interval: it is counted, and there is nothing to measure.
    const one = describeMeasures({ measured: measureRuns({ runs: [[1024]], share: 25, spreads: 2, nearerThan: 7 }), share: 25, spreads: 2, nearerThan: 7 });
    assert.deepEqual(one.marked, { textKey: "sensor_marked_value", values: { marked: 0, received: 1, percent: 0 } });
    assert.deepEqual([one.sdnn, one.rmssd, one.pnn50], [UNKNOWN, UNKNOWN, UNKNOWN]);
    assert.deepEqual(one.from, { textKey: "sensor_measured_from_value", values: { intervals: 1, differences: 0, runs: 1 } });
    // Two runs of one interval: an SDNN and nothing else.
    const two = describeMeasures({ measured: measureRuns({ runs: [[1000], [1100]], share: 25, spreads: 2, nearerThan: 7 }), share: 25, spreads: 2, nearerThan: 7 });
    assert.deepEqual(two.sdnn, { textKey: "sensor_ms_value", values: { value: 69.1 } });
    assert.deepEqual([two.rmssd, two.pnn50], [UNKNOWN, UNKNOWN]);
    // A share that was refused.
    const refused = describeMeasures({ measured: measureRuns({ runs: [[1024, 1076]], share: 0, spreads: 2, nearerThan: 7 }), share: 0, spreads: 2, nearerThan: 7 });
    assert.deepEqual([refused.marked, refused.leftOut, refused.sdnn, refused.rmssd, refused.pnn50, refused.from],
        [UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN]);
});

test("the page marks with the shared rule's own share until a protocol names one", function () {
    assert.equal(context.share, 25);
    assert.equal(context.spreads, 2);
    assert.equal(context.nearerThan, 7);
    assert.deepEqual(context.runs, []);
});
