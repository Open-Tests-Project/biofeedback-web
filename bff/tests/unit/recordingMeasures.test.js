"use strict";

// The measures of a recording in several runs, held to the cases of the
// shared repository (open-tests-spec, biofeedback/cases), of which
// tests/shared/recording-measure-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const measureRecording = require("frontend/src/features/measureRecording");
const measureIntervals = require("frontend/src/features/measureIntervals");
const markIntervals = require("frontend/src/features/markIntervals");

const copy = path.resolve(process.cwd(), "tests", "shared", "recording-measure-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));
const oneRun = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "tests", "shared", "interval-measure-cases.json"), "utf8"));
const marked = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "tests", "shared", "interval-mark-cases.json"), "utf8"));

const MEASURES = ["sdnnMs", "rmssdMs", "pnn50"];
const COUNTS = ["differencesOver50", "intervals", "differences", "runs"];

// The shared repository's own words for how near is right: a measure
// differs from the one written by less than one part in a thousand million,
// and a measure written as 0 is 0.
function assertNear(found, written, where) {
    if (written === null || written === 0) {
        assert.equal(found, written, where);
        return;
    }
    assert.equal(typeof found, "number", where);
    assert.ok(Math.abs(found - written) <= 1e-9 * Math.abs(written), where + ": " + found + " is not " + written);
}

function assertGives(found, gives, where) {
    assert.deepEqual(Object.keys(found).sort(), MEASURES.concat(COUNTS).sort(), where);
    for (const name of COUNTS) {
        assert.equal(found[name], gives[name], where + ", " + name);
    }
    for (const name of MEASURES) {
        assertNear(found[name], gives[name], where + ", " + name);
    }
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/recording-measure-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 27);
    for (const one of shared.cases) {
        // The same from plain lists and from the numbers of two bytes a
        // sensor's packet is made of.
        assertGives(measureRecording(one.runs), one.gives, one.name);
        assertGives(measureRecording(one.runs.map(function (run) {
            return Uint16Array.from(run);
        })), one.gives, one.name);
    }
});

test("the runs in the other order, and each read backwards, give the same", function () {
    for (const one of shared.cases) {
        assertGives(measureRecording(one.runs.slice().reverse()), one.gives, one.name);
        assertGives(measureRecording(one.runs.map(function (run) {
            return run.slice().reverse();
        })), one.gives, one.name);
    }
});

test("a recording in one run gives exactly what the rule for one run gives", function () {
    for (const one of oneRun.cases) {
        const found = measureRecording([one.intervals]);
        const alone = measureIntervals(one.intervals);
        for (const name of Object.keys(alone)) {
            assert.equal(found[name], alone[name], one.name + ", " + name);
        }
        assert.equal(found.intervals, one.intervals.length, one.name);
        assert.equal(found.differences, Math.max(0, one.intervals.length - 1), one.name);
        assert.equal(found.runs, one.intervals.length === 0 ? 0 : 1, one.name);
    }
});

test("runs of no interval, wherever they are, change nothing", function () {
    for (const one of shared.cases) {
        const withEmpty = [[]];
        for (const run of one.runs) {
            withEmpty.push(run, [], new Uint16Array(0));
        }
        assertGives(measureRecording(withEmpty), one.gives, one.name);
    }
});

test("no run is changed by being measured", function () {
    const runs = [[1024, 1076, 1024], [990], [1000, 1100]];
    measureRecording(runs);
    assert.deepEqual(runs, [[1024, 1076, 1024], [990], [1000, 1100]]);
});

test("the counts are whole numbers that fit together, and a measure is never less than 0", function () {
    for (const one of shared.cases) {
        const found = measureRecording(one.runs);
        for (const name of COUNTS) {
            assert.ok(Number.isInteger(found[name]) && found[name] >= 0, one.name + ", " + name);
        }
        assert.equal(found.differences, found.intervals - found.runs, one.name);
        assert.ok(found.differencesOver50 <= found.differences, one.name);
        for (const name of MEASURES) {
            assert.ok(found[name] === null || found[name] >= 0, one.name + ", " + name);
        }
        assert.ok(found.pnn50 === null || found.pnn50 < 100, one.name);
    }
});

test("what the marks leave of every shared run of intervals can be measured", function () {
    // The two functions together, as a page will use them: the runs that
    // markIntervals leaves are what measureRecording takes.
    for (const one of marked.cases) {
        const left = markIntervals(one.intervals, one.share === undefined ? 25 : one.share);
        assert.equal(left.ok, true, one.name);
        const found = measureRecording(left.runs);
        assert.equal(found.intervals, one.intervals.length - left.markedCount, one.name);
        assert.equal(found.runs, left.runs.length, one.name);
        assert.equal(found.differences, found.intervals - found.runs, one.name);
    }
});

// Longer than any shared case, with answers that can be written down
// without working them out by the function: a day of beats in a hundred
// runs of a thousand, the shortest and the longest by turns.
test("a hundred thousand intervals in a hundred runs, the shortest and the longest by turns", function () {
    const runs = [];
    for (let number = 0; number < 100; number += 1) {
        const run = new Uint16Array(1000);
        for (let at = 1; at < 1000; at += 2) {
            run[at] = 65535;
        }
        runs.push(run);
    }
    const found = measureRecording(runs);
    const count = 100000;
    // Half the intervals are 65535 / 2 above the mean and half as far
    // below; every difference inside a run is 65535 units, and the step
    // back to 0 at each break is not a difference.
    assertNear(found.sdnnMs, 65535 / 2 * Math.sqrt(count / (count - 1)) * 125 / 128, "sdnnMs");
    assertNear(found.rmssdMs, 65535 * 125 / 128, "rmssdMs");
    assert.equal(found.differencesOver50, 99900);
    assertNear(found.pnn50, 99900 * 100 / 99901, "pnn50");
    assert.equal(found.intervals, count);
    assert.equal(found.differences, 99900);
    assert.equal(found.runs, 100);
});

test("a hundred steady runs, each a little slower than the last: only SDNN sees it", function () {
    const runs = [];
    for (let number = 0; number < 100; number += 1) {
        runs.push(new Uint16Array(1000).fill(1000 + 60 * number));
    }
    const found = measureRecording(runs);
    // The runs are 60 units apart, more than 50 ms, and no step from one to
    // the next is taken. The levels 0, 60, ... 5940 have a mean square
    // distance from their middle of 60² × (100² − 1) / 12.
    assertNear(found.sdnnMs, Math.sqrt(3600 * 9999 / 12 * 100000 / 99999) * 125 / 128, "sdnnMs");
    assert.equal(found.rmssdMs, 0);
    assert.equal(found.differencesOver50, 0);
    assert.equal(found.pnn50, 0);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "recording-measure-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
