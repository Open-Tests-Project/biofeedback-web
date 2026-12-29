"use strict";

// The service that asks the API whether it runs, against a small server
// that stands in for the API and answers what each test tells it to.

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const process = require("node:process");

const getApiHealthService = require(path.resolve(process.cwd(), "backend", "src", "services", "getApiHealth"));

async function withApi(answer, run) {
    const asked = [];
    const server = http.createServer(function respond(request, response) {
        asked.push(request.method + " " + request.url);
        answer(response);
    });
    await new Promise(function listen(resolve) {
        server.listen(0, "127.0.0.1", resolve);
    });
    try {
        return await run("http://127.0.0.1:" + server.address().port, asked);
    } finally {
        server.closeAllConnections();
        await new Promise(function close(resolve) {
            server.close(resolve);
        });
    }
}

function json(status, body) {
    return function answer(response) {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(typeof body === "string" ? body : JSON.stringify(body));
    };
}

test("an API that runs: its name and version, and nothing else of its answer", async function () {
    const good = { code: 200, data: { service: "biofeedback-api", version: "9.9.9", secret: "not for the page" }, more: 1 };
    await withApi(json(200, good), async function (apiUrl, asked) {
        const result = await getApiHealthService({ apiUrl: apiUrl, payload: {} });
        assert.deepEqual(result, { code: 200, data: { service: "biofeedback-api", version: "9.9.9" } });
        assert.deepEqual(asked, ["GET /v1/health"]);
    });
});

test("an answer that is not the one expected is not passed on", async function () {
    const answers = [
        json(500, { code: 500, message: "The API failed" }),
        json(200, { code: 500, data: { service: "x", version: "1" } }),
        json(200, { code: 200 }),
        json(200, { code: 200, data: null }),
        json(200, { code: 200, data: { service: "x", version: 1 } }),
        json(200, { code: 200, data: { version: "1" } }),
        json(200, null),
        json(200, [])
    ];
    for (const answer of answers) {
        await withApi(answer, async function (apiUrl) {
            assert.deepEqual(await getApiHealthService({ apiUrl: apiUrl, payload: {} }), { code: 502, message: "API_ANSWER_NOT_UNDERSTOOD" });
        });
    }
});

test("an API that is not there, answers no JSON or sends elsewhere is not reached", async function () {
    await withApi(json(200, "<html>not the API</html>"), async function (apiUrl) {
        assert.deepEqual(await getApiHealthService({ apiUrl: apiUrl, payload: {} }), { code: 502, message: "API_NOT_REACHED" });
    });
    await withApi(function redirect(response) {
        response.writeHead(302, { location: "http://127.0.0.1:1/" });
        response.end();
    }, async function (apiUrl) {
        assert.deepEqual(await getApiHealthService({ apiUrl: apiUrl, payload: {} }), { code: 502, message: "API_NOT_REACHED" });
    });
    // A port nothing listens on: the one a server has just left.
    const gone = await withApi(json(200, {}), async function (apiUrl) {
        return apiUrl;
    });
    assert.deepEqual(await getApiHealthService({ apiUrl: gone, payload: {} }), { code: 502, message: "API_NOT_REACHED" });
});
