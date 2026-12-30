"use strict";

// What is left out between two marks that are close, held to the cases of
// the shared repository (open-tests-spec, biofeedback/cases), of which
// tests/shared/close-mark-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const leaveOutCloseMarks = require("frontend/src/features/leaveOutCloseMarks");
const markFarFromPace = require("frontend/src/features/markFarFromPace");

const copy = path.resolve(process.cwd(), "tests", "shared", "close-mark-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));
const paceCases = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "tests", "shared", "pace-mark-cases.json"), "utf8")).cases;
const markCases = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "tests", "shared", "interval-mark-cases.json"), "utf8")).cases;

const B = 1024;
const M = 2048; // a missed beat: two beats sent as one interval

function steady(count) {
    return new Array(count).fill(B);
}

function numbersOf(one) {
    return [
        one.share === undefined ? 25 : one.share,
        one.spreads === undefined ? 2 : one.spreads,
        one.nearerThan === undefined ? 7 : one.nearerThan
    ];
}

function assertGives(found, gives, where) {
    assert.equal(found.ok, true, where);
    assert.deepEqual(Object.keys(found).sort(), ["leftOut", "leftOutCount", "leftOutPercent", "marked", "markedCount", "ok", "runs"], where);
    assert.deepEqual(found.marked, gives.marked, where);
    assert.equal(found.markedCount, gives.markedCount, where);
    assert.deepEqual(found.leftOut, gives.leftOut, where);
    assert.equal(found.leftOutCount, gives.leftOutCount, where);
    assert.deepEqual(found.runs, gives.runs, where);
    if (gives.leftOutPercent === null || gives.leftOutPercent === 0) {
        assert.equal(found.leftOutPercent, gives.leftOutPercent, where);
    } else {
        assert.ok(Math.abs(found.leftOutPercent - gives.leftOutPercent) <= 1e-9 * gives.leftOutPercent, where);
    }
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/close-mark-cases");
    assert.equal(shared.formatVersion, 2);
    assert.ok(shared.cases.length >= 36);
    for (const one of shared.cases) {
        const [share, spreads, nearerThan] = numbersOf(one);
        // The same from a plain list and from the numbers of two bytes a
        // sensor's packet is made of.
        assertGives(leaveOutCloseMarks(one.intervals, share, spreads, nearerThan), one.gives, one.name);
        assertGives(leaveOutCloseMarks(Uint16Array.from(one.intervals), share, spreads, nearerThan), one.gives, one.name);
    }
});

test("the marks are those of the two rules that mark, and with the number 1 nothing else is left out", function () {
    for (const one of markCases.concat(paceCases, shared.cases)) {
        const share = one.share === undefined ? 25 : one.share;
        const spreads = one.spreads === undefined ? 2 : one.spreads;
        const alone = markFarFromPace(one.intervals, share, spreads);
        const found = leaveOutCloseMarks(one.intervals, share, spreads, 1);
        assert.deepEqual(found.marked, alone.marked, one.name);
        assert.deepEqual(found.leftOut, alone.marked, one.name);
        assert.deepEqual(found.runs, alone.runs, one.name);
        assert.equal(found.leftOutCount, alone.markedCount, one.name);
        assert.equal(found.leftOutPercent, alone.markedPercent, one.name);
        assert.deepEqual(leaveOutCloseMarks(one.intervals, share, spreads, 7).marked, alone.marked, one.name);
    }
});

test("a run read backwards gives the same, backwards", function () {
    for (const one of shared.cases) {
        const [share, spreads, nearerThan] = numbersOf(one);
        const found = leaveOutCloseMarks(one.intervals.slice().reverse(), share, spreads, nearerThan);
        assert.deepEqual(found.leftOut, one.gives.leftOut.slice().reverse(), one.name);
        assert.deepEqual(found.runs, one.gives.runs.slice().reverse().map(function backwards(run) {
            return run.slice().reverse();
        }), one.name);
    }
});

test("every interval is left out or in one run, a mark is always left out, and nothing outside the marks is", function () {
    for (const one of shared.cases) {
        const [share, spreads, nearerThan] = numbersOf(one);
        const found = leaveOutCloseMarks(one.intervals, share, spreads, nearerThan);
        const kept = one.intervals.filter(function isKept(interval, place) {
            return !found.leftOut[place];
        });
        assert.deepEqual([].concat.apply([], found.runs), kept, one.name);
        assert.ok(found.runs.every(function notEmpty(run) {
            return run.length > 0;
        }), one.name);
        const first = found.marked.indexOf(true);
        const last = found.marked.lastIndexOf(true);
        found.leftOut.forEach(function each(isOut, place) {
            assert.ok(!found.marked[place] || isOut, one.name);
            assert.ok(!isOut || (place >= first && place <= last && first !== -1), one.name);
        });
    }
});

test("exactly at the number: one fewer between two marks is left out, as many is kept", function () {
    for (let nearerThan = 1; nearerThan <= 20; nearerThan += 1) {
        for (const between of [nearerThan - 1, nearerThan]) {
            if (between < 1) {
                continue;
            }
            const run = steady(5).concat([M], steady(between), [M], steady(5));
            const found = leaveOutCloseMarks(run, 25, 2, nearerThan);
            assert.equal(found.markedCount, 2, nearerThan + ", " + between);
            assert.equal(found.leftOutCount, between < nearerThan ? between + 2 : 2, nearerThan + ", " + between);
            assert.equal(found.runs.length, between < nearerThan ? 2 : 3, nearerThan + ", " + between);
        }
    }
});

test("a number, a share or spreads that are not ones are refused, and a missing one is not taken for the rule's own", function () {
    const run = steady(5).concat([M, B, M], steady(5));
    for (const nearerThan of [undefined, null, 0, -7, 6.5, "7", NaN, Infinity]) {
        assert.deepEqual(leaveOutCloseMarks(run, 25, 2, nearerThan), { ok: false, reason: "nearer-than" });
    }
    for (const share of [undefined, null, 0, 25.5, "25"]) {
        assert.deepEqual(leaveOutCloseMarks(run, share, 2, 7), { ok: false, reason: "share" });
    }
    for (const spreads of [undefined, null, 0, -2, 1.5, "2", NaN, Infinity]) {
        assert.deepEqual(leaveOutCloseMarks(run, 25, spreads, 7), { ok: false, reason: "spreads" });
    }
    assert.deepEqual(leaveOutCloseMarks([], 25, 2, undefined), { ok: false, reason: "nearer-than" });
    // Where several are wrong, the first in the order share, spreads,
    // number is the one named, as in the shared repository's reference.
    assert.deepEqual(leaveOutCloseMarks(run, 0, 0, 0), { ok: false, reason: "share" });
    assert.deepEqual(leaveOutCloseMarks(run, 25, 0, 0), { ok: false, reason: "spreads" });
    assert.deepEqual(leaveOutCloseMarks(run, 0, 2, 0), { ok: false, reason: "share" });
    // The three numbers are not taken one for another: 25, 2, 7 in their places.
    const three = steady(20).concat([512, 405, 442], steady(4), [M], steady(20));
    assert.equal(leaveOutCloseMarks(three, 25, 2, 7).leftOutCount, 8);
    assert.equal(leaveOutCloseMarks(three, 25, 2, 4).leftOutCount, 4);
});

test("the run and its marks are not changed", function () {
    const run = steady(5).concat([M, B, M], steady(5));
    const before = run.slice();
    const found = leaveOutCloseMarks(run, 25, 2, 7);
    assert.deepEqual(run, before);
    // The marks given back are not the list of what is left out.
    assert.notEqual(found.marked, found.leftOut);
    assert.deepEqual(found.marked.filter(Boolean).length, 2);
    assert.deepEqual(found.leftOut.filter(Boolean).length, 3);
});

// Longer than any shared case, with an answer that can be written down: a
// day of beats with two missed beats four apart every thousand.
test("a hundred thousand intervals with a pair of close marks every thousand", function () {
    const run = new Uint16Array(100000).fill(B);
    for (let at = 500; at < run.length; at += 1000) {
        run[at] = M;
        run[at + 5] = M;
    }
    const found = leaveOutCloseMarks(run, 25, 2, 7);
    assert.equal(found.markedCount, 200);
    assert.equal(found.leftOutCount, 600);
    assert.equal(found.leftOutPercent, 0.6);
    assert.equal(found.runs.length, 101);
    assert.equal(found.runs[0].length, 500);
    assert.equal(found.runs[1].length, 994);
    assert.equal(found.runs[100].length, 494);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "close-mark-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
