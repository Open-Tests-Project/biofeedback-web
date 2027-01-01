"use strict";

// The spatiotemporal index of a set of records, held to the cases of the
// shared repository (open-tests-spec, speech/cases), of which
// tests/shared/spatiotemporal-index-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const heightOf = require("frontend/src/features/heightOf");
const measureSpatiotemporalIndex = require("frontend/src/features/measureSpatiotemporalIndex");
const sizeRecord = require("frontend/src/features/sizeRecord");
const spreadOf = require("frontend/src/features/spreadOf");
const steadyRecord = require("frontend/src/features/steadyRecord");
const stretchRecord = require("frontend/src/features/stretchRecord");
const sumOf = require("frontend/src/features/sumOf");

const copy = path.resolve(process.cwd(), "tests", "shared", "spatiotemporal-index-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

const USUAL = { points: 1000, firstPoint: 20, step: 20, order: "time-first", divisor: "one-less" };
const REASONS = ["divisor", "first-point", "flat-record", "order", "points", "record", "records", "settings", "short-record", "step",
    "too-few-records", "value"];

// The shared repository's own words for how near is right: a deviation
// to a thousand-millionth, the index to a thousand-millionth for each
// deviation it adds; the count exactly.
function assertGives(found, gives, where) {
    assert.deepEqual(Object.keys(found).sort(), ["deviations", "index", "ok", "records"], where);
    assert.equal(found.ok, true, where);
    assert.equal(found.records, gives.records, where);
    assert.equal(found.deviations.length, gives.deviations.length, where);
    for (let place = 0; place < found.deviations.length; place += 1) {
        assert.ok(Math.abs(found.deviations[place] - gives.deviations[place]) <= 1e-9,
            where + ", deviation " + (place + 1) + ": " + found.deviations[place] + " is not " + gives.deviations[place]);
    }
    assert.ok(Math.abs(found.index - gives.index) <= 1e-9 * gives.deviations.length, where + ", index: " + found.index + " is not " + gives.index);
}

// One repetition of a made-up phrase: three openings, a little longer or
// shorter and a little different each time.
function repetition(number, length) {
    const record = [];
    for (let place = 0; place < length; place += 1) {
        const along = place / (length - 1);
        record.push(Math.sin(along * 6 * Math.PI) * (1 + 0.1 * Math.sin(number)) + 0.05 * Math.sin(number * 7 + place));
    }
    return record;
}

function repetitions(count) {
    const records = [];
    for (let number = 0; number < count; number += 1) {
        records.push(repetition(number, 28 + number % 5));
    }
    return records;
}

test("every shared case gives what the shared repository says, or is refused for its reason", function () {
    assert.equal(shared.format, "open-tests/spatiotemporal-index-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 95);
    let given = 0;
    const reasons = new Set();
    for (const one of shared.cases) {
        const found = measureSpatiotemporalIndex(one.settings, one.records);
        if (one.refused !== undefined) {
            assert.deepEqual(found, { ok: false, reason: one.refused }, one.name);
            reasons.add(one.refused);
            continue;
        }
        given += 1;
        assertGives(found, one.gives, one.name);
    }
    assert.ok(given >= 51);
    assert.deepEqual(Array.from(reasons).sort(), REASONS);
});

test("the records and the settings are not changed by being measured", function () {
    const records = repetitions(10);
    const before = JSON.stringify(records);
    const settings = Object.assign({}, USUAL);
    measureSpatiotemporalIndex(settings, records);
    assert.equal(JSON.stringify(records), before);
    assert.deepEqual(settings, USUAL);
});

test("under the usual settings there are 50 deviations, none below 0, and the index is their sum", function () {
    const found = measureSpatiotemporalIndex(USUAL, repetitions(10));
    assert.equal(found.ok, true);
    assert.equal(found.records, 10);
    assert.equal(found.deviations.length, 50);
    let sum = 0;
    for (const deviation of found.deviations) {
        assert.ok(deviation >= 0);
        sum += deviation;
    }
    assert.ok(Math.abs(found.index - sum) <= 1e-9);
    assert.ok(found.index > 0);
});

test("the order of the records does not move the index, and neither does where a record lies or how large it is", function () {
    const records = repetitions(10);
    const found = measureSpatiotemporalIndex(USUAL, records);
    const turned = measureSpatiotemporalIndex(USUAL, records.slice().reverse());
    assert.ok(Math.abs(turned.index - found.index) <= 5e-8);
    const moved = records.map(function (record, number) {
        return record.map(function (value) {
            return value * (3 + number) + 250 * number;
        });
    });
    assert.ok(Math.abs(measureSpatiotemporalIndex(USUAL, moved).index - found.index) <= 5e-8);
});

test("records that are the same but for their length, size and place have an index of nothing", function () {
    const records = [];
    for (let number = 0; number < 5; number += 1) {
        const record = [];
        for (let place = 0; place < 20 * (number + 1) + 1; place += 1) {
            // A straight climb and fall: the same shape on any number of values.
            const along = place / (20 * (number + 1));
            record.push((along <= 0.5 ? along : 1 - along) * (number + 2) + number);
        }
        records.push(record);
    }
    const found = measureSpatiotemporalIndex({ points: 101, firstPoint: 1, step: 1, order: "time-first", divisor: "one-less" }, records);
    assert.equal(found.ok, true);
    assert.ok(found.index <= 1e-9, String(found.index));
});

test("a record that keeps exactly a thousandth of its height on its points is taken, and one that keeps less is flat", function () {
    const two = { points: 2, firstPoint: 1, step: 1, order: "time-first", divisor: "one-less" };
    // On two points a record is its first and its last value.
    assert.equal(measureSpatiotemporalIndex(two, [[0, 1000, 1], [0, 5, 3]]).ok, true);
    assert.deepEqual(measureSpatiotemporalIndex(two, [[0, 1000, 0.5], [0, 5, 3]]), { ok: false, reason: "flat-record" });
    // With the size first the record is sized as it came, and is not flat.
    assert.equal(measureSpatiotemporalIndex(Object.assign({}, two, { order: "size-first" }), [[0, 1000, 0.5], [0, 5, 3]]).ok, true);
});

test("a record far longer than any shared case", function () {
    const records = [];
    for (let number = 0; number < 4; number += 1) {
        records.push(repetition(number, 200000 + number));
    }
    const found = measureSpatiotemporalIndex(USUAL, records);
    assert.equal(found.ok, true);
    assert.equal(found.deviations.length, 50);
});

test("a sum keeps what a plain sum loses", function () {
    assert.equal(sumOf([]), 0);
    assert.equal(sumOf([1, 1e100, 1, -1e100]), 2);
    assert.equal(sumOf([1e100, 1, -1e100, 1]), 2);
    assert.equal(sumOf(new Array(10).fill(0.1)), 1);
});

test("the spread of values, divided by one less and by their number", function () {
    assert.equal(spreadOf([2, 4, 4, 4, 5, 5, 7, 9], false), 2);
    assert.ok(Math.abs(spreadOf([2, 4, 4, 4, 5, 5, 7, 9], true) - Math.sqrt(32 / 7)) <= 1e-12);
    assert.equal(spreadOf([3, 3, 3], true), 0);
});

test("a steadied record starts at 0 and reaches 1 or -1, and the record is left as it was", function () {
    const record = [999999.25, 999999.5, 999999.0];
    assert.deepEqual(steadyRecord(record), [0, 1, -1]);
    assert.deepEqual(record, [999999.25, 999999.5, 999999.0]);
    assert.deepEqual(steadyRecord([5, 3, 4]), [0, -1, -0.5]);
});

test("a stretched record keeps its first and last value and lies on straight lines between", function () {
    assert.deepEqual(stretchRecord([0, 10], 5), [0, 2.5, 5, 7.5, 10]);
    assert.deepEqual(stretchRecord([0, 10, 0], 5), [0, 5, 10, 5, 0]);
    assert.deepEqual(stretchRecord([1, 2, 3, 4, 5], 3), [1, 3, 5]);
    assert.deepEqual(stretchRecord([7, 9], 2), [7, 9]);
});

test("a sized record has a mean of nothing and a spread of one", function () {
    const sized = sizeRecord(repetition(3, 40), true);
    assert.ok(Math.abs(sumOf(sized)) <= 1e-9);
    assert.ok(Math.abs(spreadOf(sized, true) - 1) <= 1e-12);
});

test("the height of values is the largest less the smallest", function () {
    assert.equal(heightOf([3, -2, 5, 0]), 7);
    assert.equal(heightOf([4]), 0);
});
