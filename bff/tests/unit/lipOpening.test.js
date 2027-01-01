"use strict";

// The opening of the lips in one picture, held to the cases of the shared
// repository (open-tests-spec, speech/cases), of which
// tests/shared/lip-opening-cases.json is a copy.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const distanceInPicture = require("frontend/src/features/distanceInPicture");
const hasExactlyKeys = require("frontend/src/features/hasExactlyKeys");
const isWholeNumber = require("frontend/src/features/isWholeNumber");
const measureLipOpening = require("frontend/src/features/measureLipOpening");

const copy = path.resolve(process.cwd(), "tests", "shared", "lip-opening-cases.json");
const shared = JSON.parse(fs.readFileSync(copy, "utf8"));

const FLAT = { depth: "left-out" };
const DEEP = { depth: "counted" };

// The shared repository's own words for how near is right: a number
// differs from the one written by less than a thousand-millionth, or by
// less than a thousand-millionth of itself where that is more.
function assertNear(found, written, where) {
    assert.equal(typeof found, "number", where);
    assert.ok(Math.abs(found - written) <= 1e-9 * Math.max(1, Math.abs(written)), where + ": " + found + " is not " + written);
}

function picture() {
    return { width: 1280, height: 720, upper: [0.5, 0.5, 0], lower: [0.5, 0.6, 0.05], left: [0.4, 0.4, -0.1], right: [0.6, 0.4, 0.1] };
}

test("every shared case gives what the shared repository says, or is refused for its reason", function () {
    assert.equal(shared.format, "open-tests/lip-opening-cases");
    assert.equal(shared.formatVersion, 1);
    assert.ok(shared.cases.length >= 96);
    let given = 0;
    const reasons = new Set();
    for (const one of shared.cases) {
        const found = measureLipOpening(one.settings, one.picture);
        if (one.refused !== undefined) {
            assert.deepEqual(found, { ok: false, reason: one.refused }, one.name);
            reasons.add(one.refused);
            continue;
        }
        given += 1;
        assert.deepEqual(Object.keys(found).sort(), ["face", "lips", "ok", "opening"], one.name);
        assert.equal(found.ok, true, one.name);
        for (const name of ["opening", "lips", "face"]) {
            assertNear(found[name], one.gives[name], one.name + ", " + name);
        }
    }
    assert.ok(given >= 33);
    assert.deepEqual(Array.from(reasons).sort(), ["depth", "no-size", "picture", "point", "settings", "size"]);
});

test("a picture and its settings are not changed by being measured", function () {
    const given = picture();
    const settings = { depth: "counted" };
    measureLipOpening(settings, given);
    assert.deepEqual(given, picture());
    assert.deepEqual(settings, { depth: "counted" });
});

test("the opening is the lips over the face, and never below 0", function () {
    for (const one of shared.cases) {
        const found = measureLipOpening(one.settings, one.picture);
        if (found.ok) {
            assert.ok(found.opening >= 0 && found.lips >= 0 && found.face >= 1, one.name);
            assert.equal(found.opening, found.lips / found.face, one.name);
        }
    }
});

test("the two lip points the other way round, and the two of the face, give the same", function () {
    for (const one of shared.cases) {
        const found = measureLipOpening(one.settings, one.picture);
        if (!found.ok) {
            continue;
        }
        const turned = Object.assign({}, one.picture, {
            upper: one.picture.lower, lower: one.picture.upper, left: one.picture.right, right: one.picture.left
        });
        assert.deepEqual(measureLipOpening(one.settings, turned), found, one.name);
    }
});

test("a face twice as large in the picture has the same opening", function () {
    const near = { width: 1000, height: 1000, upper: [0.5, 0.4, 0], lower: [0.5, 0.6, 0], left: [0.3, 0.2, 0], right: [0.7, 0.2, 0] };
    const far = { width: 1000, height: 1000, upper: [0.5, 0.45, 0], lower: [0.5, 0.55, 0], left: [0.4, 0.3, 0], right: [0.6, 0.3, 0] };
    assertNear(measureLipOpening(FLAT, near).opening, measureLipOpening(FLAT, far).opening, "near and far");
    assertNear(measureLipOpening(FLAT, near).lips, 2 * measureLipOpening(FLAT, far).lips, "the lips in picture elements");
});

test("the depth is counted only where the settings say so", function () {
    const flat = measureLipOpening(FLAT, picture());
    const deep = measureLipOpening(DEEP, picture());
    assert.ok(deep.lips > flat.lips);
    assert.ok(deep.face > flat.face);
    assertNear(flat.lips, 72, "lips, depth left out");
    assertNear(deep.lips, Math.hypot(72, 64), "lips, depth counted");
});

test("a distance in a picture: across by the width, down by the height, deep by the width", function () {
    assert.equal(distanceInPicture([0, 0, 0], [0.5, 0, 0], 1280, 720, false), 640);
    assert.equal(distanceInPicture([0, 0, 0], [0, 0.5, 0], 1280, 720, false), 360);
    assert.equal(distanceInPicture([0, 0, 0], [0, 0, 0.5], 1280, 720, false), 0);
    assert.equal(distanceInPicture([0, 0, 0], [0, 0, 0.5], 1280, 720, true), 640);
    assert.equal(distanceInPicture([0.25, 0.5, 1], [0.25, 0.5, 1], 1280, 720, true), 0);
});

test("a whole number is one however a file wrote it", function () {
    for (const value of [0, 1, -3, 10.0, 1e4, JSON.parse("1280.0")]) {
        assert.equal(isWholeNumber(value), true, String(value));
    }
    for (const value of [10.5, "10", true, false, null, undefined, NaN, Infinity, [10], {}]) {
        assert.equal(isWholeNumber(value), false, String(value));
    }
});

test("an object with the named parts and nothing else", function () {
    assert.equal(hasExactlyKeys({ a: 1, b: undefined }, ["a", "b"]), true);
    assert.equal(hasExactlyKeys({}, []), true);
    assert.equal(hasExactlyKeys({ a: 1 }, ["a", "b"]), false);
    assert.equal(hasExactlyKeys({ a: 1, b: 2, c: 3 }, ["a", "b"]), false);
    assert.equal(hasExactlyKeys({ a: 1, c: 3 }, ["a", "b"]), false);
    for (const value of [null, undefined, ["a", "b"], "ab", 2, true]) {
        assert.equal(hasExactlyKeys(value, ["a", "b"]), false, String(value));
    }
    // A part that comes from elsewhere than the object itself is not its part.
    assert.equal(hasExactlyKeys(Object.create({ a: 1 }), ["a"]), false);
});
