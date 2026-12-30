"use strict";

// The three measures of a run of intervals, held to the cases of the
// shared repository (open-tests-spec, biofeedback/cases), of which
// tests/shared/interval-measure-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const measureIntervals = require("frontend/src/features/measureIntervals");

const copy = path.resolve(process.cwd(), "tests", "shared", "interval-measure-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

const MEASURES = ["sdnnMs", "rmssdMs", "pnn50"];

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
    assert.deepEqual(Object.keys(found).sort(), ["differencesOver50", "pnn50", "rmssdMs", "sdnnMs"], where);
    assert.equal(found.differencesOver50, gives.differencesOver50, where);
    for (const name of MEASURES) {
        assertNear(found[name], gives[name], where + ", " + name);
    }
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/interval-measure-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 27);
    for (const one of shared.cases) {
        // The same from a plain list and from the numbers of two bytes a
        // sensor's packet is made of.
        assertGives(measureIntervals(one.intervals), one.gives, one.name);
        assertGives(measureIntervals(Uint16Array.from(one.intervals)), one.gives, one.name);
    }
});

test("a run read backwards gives the same", function () {
    for (const one of shared.cases) {
        assertGives(measureIntervals(one.intervals.slice().reverse()), one.gives, one.name);
    }
});

test("a run is not changed by being measured", function () {
    const run = [1024, 1076, 1024, 990];
    measureIntervals(run);
    assert.deepEqual(run, [1024, 1076, 1024, 990]);
});

test("a count is a whole number and a measure is never less than 0", function () {
    for (const one of shared.cases) {
        const found = measureIntervals(one.intervals);
        assert.ok(Number.isInteger(found.differencesOver50), one.name);
        for (const name of MEASURES) {
            assert.ok(found[name] === null || found[name] >= 0, one.name + ", " + name);
        }
    }
});

// Longer than any shared case, with answers that can be written down
// without working them out by the function: a day of beats, the shortest
// and the longest by turns. The whole numbers of the shorter way pass both
// what a number of JavaScript holds exactly and what 64 bits hold.
test("a hundred thousand intervals, the shortest and the longest by turns", function () {
    const count = 100000;
    const run = new Uint16Array(count);
    for (let at = 1; at < count; at += 2) {
        run[at] = 65535;
    }
    const found = measureIntervals(run);
    // Half the intervals are 65535 / 2 above the mean and half as far
    // below; every difference is 65535 units.
    assertNear(found.sdnnMs, 65535 / 2 * Math.sqrt(count / (count - 1)) * 125 / 128, "sdnnMs");
    assertNear(found.rmssdMs, 65535 * 125 / 128, "rmssdMs");
    assert.equal(found.differencesOver50, count - 1);
    assertNear(found.pnn50, (count - 1) * 100 / count, "pnn50");
});

test("a hundred thousand long intervals with one a unit longer", function () {
    const count = 100000;
    const run = new Uint16Array(count).fill(65534);
    run[count / 2] = 65535;
    const found = measureIntervals(run);
    // One interval is (count - 1) / count above the mean and the others
    // 1 / count below it: the squared distances add up to (count - 1) / count.
    assertNear(found.sdnnMs, Math.sqrt(1 / count) * 125 / 128, "sdnnMs");
    assertNear(found.rmssdMs, Math.sqrt(2 / (count - 1)) * 125 / 128, "rmssdMs");
    assert.equal(found.differencesOver50, 0);
    assert.equal(found.pnn50, 0);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "interval-measure-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
