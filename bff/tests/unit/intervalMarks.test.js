"use strict";

// The marks on the intervals that lie far from their neighbours, held to
// the cases of the shared repository (open-tests-spec, biofeedback/cases),
// of which tests/shared/interval-mark-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const markIntervals = require("frontend/src/features/markIntervals");

const copy = path.resolve(process.cwd(), "tests", "shared", "interval-mark-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

// The rule's own share. A shared case that names none has this one.
const RULE_SHARE = 25;

function shareOf(one) {
    return Object.hasOwn(one, "share") ? one.share : RULE_SHARE;
}

// The shared repository's own words for how near is right: the marks, their
// number and the runs are exact, and the percentage differs from the one
// written by less than one part in a thousand million.
function assertGives(found, gives, where) {
    assert.deepEqual(Object.keys(found).sort(), ["marked", "markedCount", "markedPercent", "ok", "runs"], where);
    assert.equal(found.ok, true, where);
    assert.deepEqual(found.marked, gives.marked, where + ", marked");
    assert.equal(found.markedCount, gives.markedCount, where + ", markedCount");
    assert.deepEqual(found.runs, gives.runs, where + ", runs");
    if (gives.markedPercent === null || gives.markedPercent === 0) {
        assert.equal(found.markedPercent, gives.markedPercent, where + ", markedPercent");
        return;
    }
    assert.ok(Math.abs(found.markedPercent - gives.markedPercent) <= 1e-9 * Math.abs(gives.markedPercent),
        where + ": " + found.markedPercent + " is not " + gives.markedPercent);
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/interval-mark-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 40);
    for (const one of shared.cases) {
        // The same from a plain list and from the numbers of two bytes a
        // sensor's packet is made of.
        assertGives(markIntervals(one.intervals, shareOf(one)), one.gives, one.name);
        assertGives(markIntervals(Uint16Array.from(one.intervals), shareOf(one)), one.gives, one.name);
    }
});

test("the shared cases have what the rule says in words", function () {
    const has = { noInterval: false, ownShare: false, marksTogether: false, nothingMarked: false, halfMiddle: false };
    for (const one of shared.cases) {
        const marked = one.gives.marked;
        has.noInterval = has.noInterval || one.intervals.length === 0;
        has.ownShare = has.ownShare || Object.hasOwn(one, "share");
        has.marksTogether = has.marksTogether || marked.some(function (mark, at) { return mark && marked[at + 1] === true; });
        has.nothingMarked = has.nothingMarked || (marked.length > 0 && !marked.includes(true));
        has.halfMiddle = has.halfMiddle || one.name.includes("ends in a half");
    }
    assert.deepEqual(has, { noInterval: true, ownShare: true, marksTogether: true, nothingMarked: true, halfMiddle: true });
});

test("a run read backwards gives the same marks and runs, backwards", function () {
    // The neighbours of an interval are as many before it as after it, so
    // the rule cannot tell which way a run is read.
    for (const one of shared.cases) {
        const found = markIntervals(one.intervals.slice().reverse(), shareOf(one));
        assert.deepEqual(found.marked, one.gives.marked.slice().reverse(), one.name);
        assert.deepEqual(found.runs, one.gives.runs.map(function (run) { return run.slice().reverse(); }).reverse(), one.name);
        assert.equal(found.markedCount, one.gives.markedCount, one.name);
    }
});

test("every interval is either marked or in one run, in its order", function () {
    for (const one of shared.cases) {
        const found = markIntervals(one.intervals, shareOf(one));
        const kept = one.intervals.filter(function (interval, at) { return !found.marked[at]; });
        assert.deepEqual(found.runs.flat(), kept, one.name);
        assert.equal(found.marked.length, one.intervals.length, one.name);
        assert.equal(found.markedCount, found.marked.filter(Boolean).length, one.name);
        assert.ok(found.runs.every(function (run) { return run.length > 0; }), one.name + ": a run is never empty");
    }
});

test("a run is not changed by being judged, and the runs are lists of their own", function () {
    const run = [1024, 1024, 2048, 1024, 1024];
    const found = markIntervals(run, RULE_SHARE);
    assert.deepEqual(run, [1024, 1024, 2048, 1024, 1024]);
    found.runs[0].push(7);
    assert.deepEqual(run, [1024, 1024, 2048, 1024, 1024]);

    const bytes = Uint16Array.from(run);
    const fromBytes = markIntervals(bytes, RULE_SHARE);
    assert.deepEqual(Array.from(bytes), run);
    assert.ok(fromBytes.runs.every(Array.isArray));
});

test("a share that is not a whole number of percent from 1 is refused, and a missing one is not taken for 25", function () {
    const run = [1024, 1024, 2048, 1024, 1024];
    for (const share of [undefined, null, 0, -25, 25.5, 0.25, "25", NaN, Infinity, true, [25], {}]) {
        assert.deepEqual(markIntervals(run, share), { ok: false, reason: "share" }, String(share));
    }
    assert.deepEqual(markIntervals(run), { ok: false, reason: "share" });
    assert.equal(markIntervals(run, 1).ok, true);
    assert.equal(markIntervals(run, RULE_SHARE).ok, true);
});

test("exactly the share is kept and one unit more is marked, for other shares too", function () {
    // Around a middle of 1000 a share of s percent is 10 × s units.
    for (const share of [1, 5, 20, 25, 30, 50, 100]) {
        const edge = 10 * share;
        assert.deepEqual(markIntervals([1000, 1000, 1000 + edge, 1000, 1000], share).marked, [false, false, false, false, false], "longer, " + share);
        assert.deepEqual(markIntervals([1000, 1000, 1000 + edge + 1, 1000, 1000], share).marked, [false, false, true, false, false], "longer, " + share);
        assert.deepEqual(markIntervals([1000, 1000, 1000 - edge, 1000, 1000], share).marked, [false, false, false, false, false], "shorter, " + share);
        if (share < 100) {
            assert.deepEqual(markIntervals([1000, 1000, 1000 - edge - 1, 1000, 1000], share).marked, [false, false, true, false, false], "shorter, " + share);
        }
    }
});

test("a middle that ends in a half is compared in whole numbers, to the last unit", function () {
    // The two in the middle of the run have all four as neighbours, and the
    // middle is 49.5. Half a unit away is 1.01 percent of it: more than 1.
    // The two at the ends have three neighbours, and each is their middle.
    assert.deepEqual(markIntervals([49, 50, 49, 50], 1).marked, [false, true, true, false]);
    // Around a middle of 50 half of one percent is a quarter of a unit, and
    // a whole unit away is 2 percent: not more than 2.
    assert.deepEqual(markIntervals([50, 50, 51, 50, 50], 2).marked, [false, false, false, false, false]);
    assert.deepEqual(markIntervals([50, 50, 51, 50, 50], 1).marked, [false, false, true, false, false]);
});

// Longer than any shared case, with answers that can be written down
// without working them out by the function: a day of steady beats with a
// missed beat every thousand.
test("a hundred thousand intervals with a missed beat every thousand", function () {
    const count = 100000;
    const run = new Uint16Array(count).fill(1024);
    for (let at = 500; at < count; at += 1000) {
        run[at] = 2048;
    }
    const found = markIntervals(run, RULE_SHARE);
    assert.equal(found.markedCount, 100);
    assert.equal(found.markedPercent, 0.1);
    for (let at = 500; at < count; at += 1000) {
        assert.equal(found.marked[at], true, "interval " + at);
    }
    // A run of 500 before the first fault, 999 between two faults, and 499
    // after the last.
    assert.deepEqual(found.runs.map(function (one) { return one.length; }),
        [500].concat(new Array(99).fill(999), [499]));
});

test("the longest intervals a sensor can send stay whole numbers", function () {
    // 65535 and 65534 by turns: every middle of four ends in a half, and
    // nothing is anywhere near a quarter away from it.
    const run = [];
    for (let at = 0; at < 1000; at += 1) {
        run.push(at % 2 === 0 ? 65535 : 65534);
    }
    const found = markIntervals(run, 1);
    assert.equal(found.markedCount, 0);
    assert.deepEqual(found.runs, [run]);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "interval-mark-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
