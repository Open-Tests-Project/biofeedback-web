"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const getHealthService = require(path.resolve(process.cwd(), "src", "system", "services", "getHealth"));
const described = require(path.resolve(process.cwd(), "package.json"));

test("the health says which service this is and its version", async function () {
    const result = await getHealthService({});
    assert.deepEqual(result, { code: 200, data: { service: "biofeedback-api", version: described.version } });
});
