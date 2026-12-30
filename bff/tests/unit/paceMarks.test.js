"use strict";

// The marks on the times between beats that are far from the pace around
// them, held to the cases of the shared repository (open-tests-spec,
// biofeedback/cases), of which tests/shared/pace-mark-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const markFarFromPace = require("frontend/src/features/markFarFromPace");
const markIntervals = require("frontend/src/features/markIntervals");

const copy = path.resolve(process.cwd(), "tests", "shared", "pace-mark-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));
const markCases = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "tests", "shared", "interval-mark-cases.json"), "utf8")).cases;

const B = 1024;

function steady(count) {
    return new Array(count).fill(B);
}

function numbersOf(one) {
    return [one.share === undefined ? 25 : one.share, one.spreads === undefined ? 2 : one.spreads];
}

function assertGives(found, gives, where) {
    assert.equal(found.ok, true, where);
    assert.deepEqual(Object.keys(found).sort(), ["farFromPace", "marked", "markedCount", "markedPercent", "ok", "runs"], where);
    assert.deepEqual(found.farFromPace, gives.farFromPace, where);
    assert.deepEqual(found.marked, gives.marked, where);
    assert.equal(found.markedCount, gives.markedCount, where);
    assert.deepEqual(found.runs, gives.runs, where);
    if (gives.markedPercent === null || gives.markedPercent === 0) {
        assert.equal(found.markedPercent, gives.markedPercent, where);
    } else {
        assert.ok(Math.abs(found.markedPercent - gives.markedPercent) <= 1e-9 * gives.markedPercent, where);
    }
}

test("every shared case gives what the shared repository says", function () {
    assert.equal(shared.format, "open-tests/pace-mark-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 35);
    for (const one of shared.cases) {
        const [share, spreads] = numbersOf(one);
        // The same from a plain list and from the numbers of two bytes a
        // sensor's packet is made of.
        assertGives(markFarFromPace(one.intervals, share, spreads), one.gives, one.name);
        assertGives(markFarFromPace(Uint16Array.from(one.intervals), share, spreads), one.gives, one.name);
    }
});

test("an interval is marked when either rule marks it, and only then", function () {
    let byPaceAlone = 0;
    let byFiveAlone = 0;
    for (const one of shared.cases.concat(markCases)) {
        const [share, spreads] = numbersOf(one);
        const five = markIntervals(one.intervals, share);
        const found = markFarFromPace(one.intervals, share, spreads);
        found.marked.forEach(function each(isMarked, place) {
            assert.equal(isMarked, five.marked[place] || found.farFromPace[place], one.name);
            byPaceAlone += found.farFromPace[place] && !five.marked[place] ? 1 : 0;
            byFiveAlone += five.marked[place] && !found.farFromPace[place] ? 1 : 0;
        });
        assert.equal(found.markedCount, found.marked.filter(Boolean).length, one.name);
    }
    // The cases have both: what this rule adds, and what it leaves to the other.
    assert.ok(byPaceAlone > 0);
    assert.ok(byFiveAlone > 0);
});

test("a run read backwards gives the same, backwards", function () {
    for (const one of shared.cases) {
        const [share, spreads] = numbersOf(one);
        const found = markFarFromPace(one.intervals.slice().reverse(), share, spreads);
        assert.deepEqual(found.farFromPace, one.gives.farFromPace.slice().reverse(), one.name);
        assert.deepEqual(found.runs, one.gives.runs.slice().reverse().map(function backwards(run) {
            return run.slice().reverse();
        }), one.name);
    }
});

test("every interval is either marked or in one run, in its order, and the run is not changed", function () {
    for (const one of shared.cases) {
        const [share, spreads] = numbersOf(one);
        const before = one.intervals.slice();
        const found = markFarFromPace(one.intervals, share, spreads);
        assert.deepEqual(one.intervals, before, one.name);
        assert.deepEqual([].concat.apply([], found.runs), one.intervals.filter(function isKept(interval, place) {
            return !found.marked[place];
        }), one.name);
        assert.ok(found.runs.every(function notEmpty(run) {
            return run.length > 0;
        }), one.name);
    }
});

test("three alike in a row among steady beats: exactly the share is kept and one unit more is marked, for other shares too", function () {
    for (const share of [1, 10, 20, 25, 30, 50, 100]) {
        // 1000 units make every share of the pace a whole number.
        const edge = 1000 + 10 * share;
        const kept = markFarFromPace(new Array(20).fill(1000).concat([edge, edge, edge], new Array(20).fill(1000)), share, 2);
        const marked = markFarFromPace(new Array(20).fill(1000).concat([edge + 1, edge + 1, edge + 1], new Array(20).fill(1000)), share, 2);
        assert.equal(kept.markedCount, 0, "share " + share);
        assert.deepEqual(marked.farFromPace.slice(20, 23), [true, true, true], "share " + share);
        assert.equal(marked.markedCount, 3, "share " + share);
    }
});

test("exactly so many spreads is kept and one unit more is marked", function () {
    // Beats of 1000 and of 1200 by turns, and one interval among them made
    // longer a unit at a time until it is marked. The middle of the pace
    // and the spread are worked out here again, apart from the function.
    function inOrder(one, other) {
        return one - other;
    }
    function edgeOf(run, at) {
        const pace = run.slice(Math.max(0, at - 10), at + 11).sort(inOrder);
        const around = run.slice(Math.max(0, at - 45), at + 46).sort(inOrder);
        return {
            apart: Math.abs(2 * run[at] - (pace[Math.floor((pace.length - 1) / 2)] + pace[Math.floor(pace.length / 2)])),
            spread: around[Math.floor(3 * around.length / 4)] - around[Math.floor(around.length / 4)]
        };
    }
    for (const spreads of [1, 2, 3]) {
        const run = [];
        for (let place = 0; place < 60; place += 1) {
            run.push(place % 2 === 0 ? 1000 : 1200);
        }
        const at = 30;
        run[at] = 1201;
        while (!markFarFromPace(run, 1, spreads).farFromPace[at]) {
            run[at] += 1;
        }
        const marked = edgeOf(run, at);
        assert.ok(marked.spread > 0, "spreads " + spreads);
        assert.ok(marked.apart > 2 * spreads * marked.spread, "spreads " + spreads);
        run[at] -= 1;
        const kept = edgeOf(run, at);
        assert.equal(markFarFromPace(run, 1, spreads).farFromPace[at], false, "spreads " + spreads);
        assert.ok(kept.apart <= 2 * spreads * kept.spread, "spreads " + spreads);
        assert.ok(kept.apart > 2 * spreads * kept.spread - 2, "spreads " + spreads);
    }
});

test("spreads or a share that are not ones are refused, and a missing one is not taken for the rule's own", function () {
    const run = steady(20).concat([9000, 10000, 9500], steady(20));
    for (const spreads of [undefined, null, 0, -2, 1.5, "2", NaN, Infinity]) {
        assert.deepEqual(markFarFromPace(run, 25, spreads), { ok: false, reason: "spreads" });
        assert.deepEqual(markFarFromPace([], 25, spreads), { ok: false, reason: "spreads" });
    }
    for (const share of [undefined, null, 0, -25, 25.5, "25", NaN]) {
        assert.deepEqual(markFarFromPace(run, share, 2), { ok: false, reason: "share" });
    }
    assert.equal(markFarFromPace(run, 25, 2).markedCount, 3);
    // Where both are wrong the share is the one named, as the shared
    // repository's reference complains of it first.
    assert.deepEqual(markFarFromPace(run, 0, 0), { ok: false, reason: "share" });
    assert.deepEqual(markFarFromPace(run, undefined, undefined), { ok: false, reason: "share" });
});

test("the lists given back are lists of their own", function () {
    const run = steady(20).concat([9000, 10000, 9500], steady(20));
    const found = markFarFromPace(run, 25, 2);
    assert.notEqual(found.farFromPace, found.marked);
    found.runs[0].push(1);
    assert.equal(run.length, 43);
    assert.equal(markFarFromPace(run, 25, 2).runs[0].length, 20);
});

// Longer than any shared case, with an answer that can be written down: a
// day of steady beats with three intervals of many seconds every thousand.
test("a hundred thousand intervals with three long ones in a row every thousand", function () {
    const run = new Uint16Array(100000).fill(B);
    for (let at = 500; at < run.length; at += 1000) {
        run[at] = 9000;
        run[at + 1] = 10000;
        run[at + 2] = 9500;
    }
    const found = markFarFromPace(run, 25, 2);
    assert.equal(markIntervals(run, 25).markedCount, 0);
    assert.equal(found.markedCount, 300);
    assert.equal(found.markedPercent, 0.3);
    assert.equal(found.runs.length, 101);
    assert.equal(found.runs[0].length, 500);
    assert.equal(found.runs[1].length, 997);
});

test("the longest intervals a sensor can send stay whole numbers", function () {
    const run = new Array(20).fill(65535).concat([0, 0, 0], new Array(20).fill(65535));
    const found = markFarFromPace(run, 25, 2);
    assert.deepEqual(found.farFromPace.slice(20, 23), [true, true, true]);
    assert.equal(found.markedCount, 3);
});

test("the copy of the shared cases is the shared repository's, when that is beside this one", function (context) {
    const home = path.resolve(process.cwd(), "..", "..", "open-tests-spec", "biofeedback", "cases", "pace-mark-cases.json");
    if (!fs.existsSync(home)) {
        context.skip("open-tests-spec is not beside this repository");
        return;
    }
    assert.equal(fs.readFileSync(copy, "utf8"), fs.readFileSync(home, "utf8"));
});
