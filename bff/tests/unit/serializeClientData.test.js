"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const serializeClientData = require(path.resolve(process.cwd(), "backend", "src", "jobs", "serializeClientData"));

test("what is handed to the page reads back as it was", function () {
    const data = { language: "it", texts: { a: "L'API: \"è\" <b>qui</b> & là \u2028 \u2029 \\ {x}" }, n: [1, null, true] };
    assert.deepEqual(JSON.parse(serializeClientData(data)), data);
});

test("no text can close the element it is put in", function () {
    const written = serializeClientData({ a: "</script><script>alert(1)</script>", b: "<!-- <script", c: "\u2028\u2029" });
    assert.ok(!written.includes("<"));
    assert.ok(!written.includes("\u2028"));
    assert.ok(!written.includes("\u2029"));
});
