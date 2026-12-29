"use strict";

// The parts of the browser side that need no browser: the store, the
// registry of elements, the results, the texts, and the home page's
// features and services. They are read with NODE_PATH set to the folder of
// the BFF, as webpack reads them.

const test = require("node:test");
const assert = require("node:assert/strict");

const contextFactory = require("frontend/context_factory");
const elementsRegistryFactory = require("frontend/elements_registry_factory");
const helpers = require("frontend/helpers");
const translate = require("frontend/utils/i18n");
const describeApiState = require("frontend/pages/home/src/features/describeApiState");
const describeBrowser = require("frontend/pages/home/src/features/describeBrowser");
const checkApi = require("frontend/pages/home/src/services/checkApi");

test("the store keeps its declared keys and refuses every other", function () {
    const context = contextFactory({ language: "", texts: {} });
    context.language = "it";
    assert.equal(context.language, "it");
    assert.throws(function () {
        context.langauge = "it";
    }, /Unknown key: "langauge"/);
    assert.throws(function () {
        return context.langauge;
    }, /Unknown key: "langauge"/);
    assert.throws(function () {
        delete context.language;
    }, /not removed/);
    assert.throws(function () {
        Object.defineProperty(context, "more", { value: 1 });
    }, /not added/);
    assert.deepEqual(Object.keys(context), ["language", "texts"]);
});

test("two stores do not share their values, nor with what they were made from", function () {
    const declared = { n: 1 };
    const one = contextFactory(declared);
    const other = contextFactory(declared);
    one.n = 2;
    assert.equal(other.n, 1);
    assert.equal(declared.n, 1);
});

// A page that counts how often it is searched.
function fakePage(elements) {
    const page = {
        searches: 0,
        querySelector: function querySelector(selector) {
            page.searches += 1;
            return elements[selector] ? elements[selector][0] : null;
        },
        querySelectorAll: function querySelectorAll(selector) {
            page.searches += 1;
            return elements[selector] || [];
        }
    };
    return page;
}

test("the registry finds elements by name, keeps what it found and looks again when told", function () {
    const elements = { "#status": [{ id: "first" }], ".row": [{ id: "a" }, { id: "b" }] };
    const page = fakePage(elements);
    const registry = elementsRegistryFactory(new Map([["status", "#status"], ["row", ".row"], ["absent", "#absent"]]), page);

    assert.equal(registry.get("status").id, "first");
    assert.equal(registry.get("status").id, "first");
    assert.equal(page.searches, 1);
    assert.equal(registry.get("absent"), null);

    elements["#status"] = [{ id: "second" }];
    assert.equal(registry.get("status").id, "first");
    assert.equal(registry.get("status", { fresh: true }).id, "second");

    const rows = registry.getAll("row");
    assert.ok(Array.isArray(rows));
    assert.deepEqual(rows.map(function id(row) {
        return row.id;
    }), ["a", "b"]);
    assert.deepEqual(registry.getAll("absent"), []);

    elements[".row"] = [];
    assert.equal(registry.getAll("row").length, 2);
    registry.invalidate("row");
    assert.equal(registry.getAll("row").length, 0);

    elements["#status"] = [{ id: "third" }];
    registry.invalidate();
    assert.equal(registry.get("status").id, "third");
});

test("the registry refuses a name it was not given", function () {
    const registry = elementsRegistryFactory(new Map([["status", "#status"]]), fakePage({}));
    for (const ask of [registry.get, registry.getAll, registry.invalidate]) {
        assert.throws(function () {
            ask("statsu");
        }, /\[ElementsRegistry\] Unknown element: "statsu"/);
    }
});

test("the server's envelope becomes a result", function () {
    assert.deepEqual(helpers.envelopeToResult({ code: 200, data: { a: 1 } }), { ok: true, data: { a: 1 } });
    assert.deepEqual(helpers.envelopeToResult({ code: 204 }), { ok: true, data: undefined });
    assert.deepEqual(helpers.envelopeToResult({ code: 502, message: "API_NOT_REACHED" }), { ok: false, message: "API_NOT_REACHED", errors: [] });
    assert.deepEqual(helpers.envelopeToResult({ code: 400, message: "M", errors: [{ field: "x", message: "y" }] }), { ok: false, message: "M", errors: [{ field: "x", message: "y" }] });
    assert.deepEqual(helpers.envelopeToResult({ code: 500 }), { ok: false, message: "REQUEST_REFUSED", errors: [] });
    for (const strange of [null, undefined, "text", [], {}, { code: "200", data: {} }, { data: {} }]) {
        assert.deepEqual(helpers.envelopeToResult(strange), { ok: false, message: "ANSWER_NOT_UNDERSTOOD", errors: [] });
    }
    assert.deepEqual(helpers.errorToResult(new Error("inner"), "SERVER_NOT_REACHED"), { ok: false, message: "SERVER_NOT_REACHED", errors: [] });
});

test("a text has its places filled, and a missing one shows its key", function () {
    const texts = { running: "Runs, version {version}", two: "{a} and {b} and {a}", plain: "No place" };
    assert.equal(translate(texts, "running", { version: "0.1.0" }), "Runs, version 0.1.0");
    assert.equal(translate(texts, "two", { a: 1, b: "$&" }), "1 and $& and 1");
    assert.equal(translate(texts, "running", {}), "Runs, version {version}");
    assert.equal(translate(texts, "running"), "Runs, version {version}");
    assert.equal(translate(texts, "plain", { version: "x" }), "No place");
    assert.equal(translate(texts, "missing"), "[missing]");
    assert.equal(translate(texts, "toString"), "[toString]");
});

test("what the page says about the API", function () {
    assert.deepEqual(describeApiState({ ok: true, data: { service: "biofeedback-api", version: "0.1.0" } }), { state: "ok", textKey: "home_api_running", values: { version: "0.1.0" } });
    assert.equal(describeApiState({ ok: false, message: "API_NOT_REACHED", errors: [] }).textKey, "home_api_not_reached");
    assert.equal(describeApiState({ ok: false, message: "SERVER_NOT_REACHED", errors: [] }).textKey, "home_server_not_reached");
    for (const result of [
        { ok: false, message: "API_ANSWER_NOT_UNDERSTOOD", errors: [] },
        { ok: false, message: "ORIGIN_NOT_ALLOWED", errors: [] },
        { ok: true, data: undefined },
        { ok: true, data: null },
        { ok: true, data: { version: 1 } }
    ]) {
        assert.deepEqual(describeApiState(result), { state: "error", textKey: "home_api_not_understood", values: {} });
    }
});

test("what the page says about the browser, for every case", function () {
    const expected = {
        "false,false,false": "home_browser_insecure",
        "false,false,true": "home_browser_insecure",
        "false,true,false": "home_browser_insecure",
        "false,true,true": "home_browser_insecure",
        "true,false,false": "home_browser_unsupported",
        "true,false,true": "home_browser_unsupported",
        "true,true,false": "home_browser_no_radio",
        "true,true,true": "home_browser_ready"
    };
    for (const secure of [false, true]) {
        for (const has of [false, true]) {
            for (const available of [false, true]) {
                const said = describeBrowser({ isSecureContext: secure, hasBluetooth: has, bluetoothAvailable: available });
                assert.equal(said.textKey, expected[[secure, has, available].join(",")]);
                assert.equal(said.state, said.textKey === "home_browser_ready" ? "ok" : "error");
            }
        }
    }
    // What is not said to be so is not so.
    assert.equal(describeBrowser({}).textKey, "home_browser_insecure");
    assert.equal(describeBrowser({ isSecureContext: true, hasBluetooth: "yes", bluetoothAvailable: 1 }).textKey, "home_browser_unsupported");
});

test("the service that checks the API asks one action and never throws", async function () {
    const original = globalThis.fetch;
    const asked = [];
    try {
        globalThis.fetch = async function fetch(url, options) {
            asked.push([url, options.method, options.body, options.headers["content-type"]]);
            return { json: async function json() {
                return { code: 200, data: { service: "biofeedback-api", version: "0.1.0" } };
            } };
        };
        assert.deepEqual(await checkApi(), { ok: true, data: { service: "biofeedback-api", version: "0.1.0" } });
        assert.deepEqual(asked, [["/api/action/getApiHealth", "POST", "{\"payload\":{}}", "application/json"]]);

        globalThis.fetch = async function fetch() {
            return { json: async function json() {
                return { code: 502, message: "API_NOT_REACHED" };
            } };
        };
        assert.deepEqual(await checkApi(), { ok: false, message: "API_NOT_REACHED", errors: [] });

        globalThis.fetch = async function fetch() {
            throw new TypeError("Failed to fetch");
        };
        assert.deepEqual(await checkApi(), { ok: false, message: "SERVER_NOT_REACHED", errors: [] });

        globalThis.fetch = async function fetch() {
            return { json: async function json() {
                throw new SyntaxError("Unexpected token <");
            } };
        };
        assert.deepEqual(await checkApi(), { ok: false, message: "SERVER_NOT_REACHED", errors: [] });
    } finally {
        globalThis.fetch = original;
    }
});
