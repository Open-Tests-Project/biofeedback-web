"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const pickPageLanguage = require(path.resolve(process.cwd(), "backend", "src", "jobs", "pickPageLanguage"));

function pick(requestedLanguage, acceptLanguage) {
    return pickPageLanguage({ requestedLanguage: requestedLanguage, acceptLanguage: acceptLanguage });
}

test("the language the address asks for comes first", function () {
    assert.equal(pick("it", "en"), "it");
    assert.equal(pick("IT-ch", "en"), "it");
    assert.equal(pick("en", "it"), "en");
});

test("a language the address asks for that is not ours is passed over", function () {
    assert.equal(pick("fr", "it"), "it");
    assert.equal(pick("", "it"), "it");
    assert.equal(pick("item", "it"), "it");
});

test("the browser's languages are taken in its order of preference", function () {
    assert.equal(pick(undefined, "it-IT,it;q=0.9,en;q=0.8"), "it");
    assert.equal(pick(undefined, "en;q=0.5, it;q=0.9"), "it");
    assert.equal(pick(undefined, "fr-FR, de;q=0.9, it;q=0.2, en;q=0.1"), "it");
    // The same weight: the one written first.
    assert.equal(pick(undefined, "en, it"), "en");
    assert.equal(pick(undefined, "it ; q=0.7 , en ; q=0.7"), "it");
});

test("a language the browser refuses is not given", function () {
    assert.equal(pick(undefined, "it;q=0, en;q=0.1"), "en");
    assert.equal(pick(undefined, "it;q=nonsense, en;q=0.1"), "en");
});

test("with no language of ours, the first of ours", function () {
    assert.equal(pick(undefined, undefined), "en");
    assert.equal(pick(undefined, ""), "en");
    assert.equal(pick(undefined, "fr, de;q=0.8, *;q=0.1"), "en");
    assert.equal(pick(undefined, "it;q=0"), "en");
});
