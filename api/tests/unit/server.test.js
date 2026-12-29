"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const buildServer = require(path.resolve(process.cwd(), "server", "index"));
const { PATHS } = require(path.resolve(process.cwd(), "server", "constants"));
const described = require(path.resolve(process.cwd(), "package.json"));
const refuseForeignHostFactory = require(path.resolve(process.cwd(), "server", "hooks", "refuseForeignHost"));

const config = { IS_PROD: false, HOST: "127.0.0.1", PORT: 0, ALLOWED_HOSTS: ["lab.example.org"] };
const local = { host: "127.0.0.1:4310" };

// What the server writes on stderr while the function runs.
async function stderrOf(run) {
    const written = [];
    const original = console.error;
    console.error = function keep(line) {
        written.push(String(line));
    };
    try {
        await run();
    } finally {
        console.error = original;
    }
    return written;
}

test("the health is answered with the envelope the description gives", async function () {
    const server = await buildServer({ config: config });
    const answer = await server.inject({ method: "GET", url: PATHS.HEALTH, headers: local });
    assert.equal(answer.statusCode, 200);
    assert.deepEqual(answer.json(), { code: 200, data: { service: "biofeedback-api", version: described.version } });
    await server.close();
});

test("a request is answered for this computer's names and for the names the settings allow, and for no other", async function () {
    const server = await buildServer({ config: config });
    for (const host of ["127.0.0.1", "localhost:4310", "LOCALHOST:1", "[::1]:4310", "[::1]", "lab.example.org", "lab.example.org:443"]) {
        const answer = await server.inject({ method: "GET", url: PATHS.HEALTH, headers: { host: host } });
        assert.equal(answer.statusCode, 200, host);
    }
    for (const host of ["attacker.example", "127.0.0.1.attacker.example", "localhost.attacker.example:4310", "lab.example.org.attacker.example", "[::2]:4310"]) {
        const answer = await server.inject({ method: "GET", url: PATHS.HEALTH, headers: { host: host } });
        assert.equal(answer.statusCode, 403, host);
        assert.deepEqual(answer.json(), { code: 403, message: "HOST_NOT_ALLOWED" });
    }
    await server.close();
});

test("a request that names no host is refused", async function () {
    // The test client always writes a Host, so the hook is asked directly.
    const hook = refuseForeignHostFactory(["127.0.0.1", "localhost", "[::1]"]);
    for (const headers of [{}, { host: "" }, { host: "[" }, { host: ":4310" }]) {
        const sent = [];
        const reply = {
            code: function code(status) {
                sent.push(status);
                return reply;
            },
            send: function send(body) {
                sent.push(body);
                return reply;
            }
        };
        await hook({ headers: headers }, reply);
        assert.deepEqual(sent, [403, { code: 403, message: "HOST_NOT_ALLOWED" }], JSON.stringify(headers));
    }
});

test("a path that does not exist is answered with the envelope", async function () {
    const server = await buildServer({ config: config });
    const answer = await server.inject({ method: "GET", url: "/v1/nothing", headers: local });
    assert.equal(answer.statusCode, 404);
    assert.equal(answer.json().code, 404);
    await server.close();
});

test("a failure is written on stderr once and its text is not in the answer", async function () {
    const server = await buildServer({ config: config });
    server.get("/fails", async function fails() {
        throw new Error("the secret path /Users/someone/data");
    });
    let answer;
    const written = await stderrOf(async function () {
        answer = await server.inject({ method: "GET", url: "/fails?participant=P007", headers: local });
    });
    assert.equal(answer.statusCode, 500);
    assert.deepEqual(answer.json(), { code: 500, message: "The API failed" });
    assert.equal(written.length, 1);
    const line = JSON.parse(written[0]);
    assert.equal(line.event, "SERVER_ERROR");
    assert.equal(line.route, "/fails");
    // The line holds the route as written in the code, never the address as sent.
    assert.ok(!written[0].includes("P007"));
    await server.close();
});

test("a request that does not fit the description is answered 400 with what did not fit", async function () {
    const server = await buildServer({ config: config });
    server.post("/checked", { schema: { body: { type: "object", required: ["name"], properties: { name: { type: "string" } } } } }, async function checked() {
        return { code: 200 };
    });
    server.post("/strict", { schema: { body: { type: "object", additionalProperties: false, properties: { count: { type: "integer" } } } } }, async function strict(request) {
        return { code: 200, data: request.body };
    });
    const answer = await server.inject({ method: "POST", url: "/checked", headers: local, payload: {} });
    assert.equal(answer.statusCode, 400);
    assert.equal(answer.json().code, 400);
    assert.equal(answer.json().errors.length, 1);
    // A member that is not expected and a value of another type are told,
    // not mended.
    const extra = await server.inject({ method: "POST", url: "/strict", headers: local, payload: { count: 1, more: true } });
    assert.equal(extra.statusCode, 400);
    const text = await server.inject({ method: "POST", url: "/strict", headers: local, payload: { count: "1" } });
    assert.equal(text.statusCode, 400);
    const right = await server.inject({ method: "POST", url: "/strict", headers: local, payload: { count: 1 } });
    assert.deepEqual(right.json(), { code: 200, data: { count: 1 } });
    const malformed = await server.inject({ method: "POST", url: "/checked", headers: Object.assign({ "content-type": "application/json" }, local), payload: "{not json" });
    assert.equal(malformed.statusCode, 400);
    assert.equal(malformed.json().code, 400);
    await server.close();
});
