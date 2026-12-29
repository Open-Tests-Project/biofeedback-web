"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const process = require("node:process");

const schemaForRoute = require(path.resolve(process.cwd(), "server", "openapi", "schemaForRoute"));

const document = {
    paths: {
        "/v1/things/{id}": {
            post: {
                parameters: [
                    { name: "id", in: "path", required: true, schema: { type: "string" } },
                    { name: "limit", in: "query", schema: { $ref: "#/components/schemas/Limit" } }
                ],
                requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/Thing" } } } },
                responses: {
                    "200": { content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/Thing" } } } } } },
                    "204": { description: "Nothing to say" }
                }
            }
        },
        "/v1/loop": { get: { responses: { "200": { content: { "application/json": { schema: { $ref: "#/components/schemas/A" } } } } } } },
        "/v1/nowhere": { get: { responses: { "200": { content: { "application/json": { schema: { $ref: "#/components/schemas/Missing" } } } } } } },
        "/v1/elsewhere": { get: { responses: { "200": { content: { "application/json": { schema: { $ref: "other.json#/Thing" } } } } } } }
    },
    components: {
        schemas: {
            Limit: { type: "integer", minimum: 1 },
            Thing: { type: "object", required: ["name"], properties: { name: { type: "string" }, parts: { type: "array", items: { $ref: "#/components/schemas/Limit" } } } },
            A: { type: "object", properties: { b: { $ref: "#/components/schemas/B" } } },
            B: { type: "object", properties: { a: { $ref: "#/components/schemas/A" } } }
        }
    }
};

test("a route's schema is taken from the description, with its references replaced", function () {
    const schema = schemaForRoute({ document: document, route: "/v1/things/{id}", method: "post" });
    assert.deepEqual(schema.body, {
        type: "object", required: ["name"],
        properties: { name: { type: "string" }, parts: { type: "array", items: { type: "integer", minimum: 1 } } }
    });
    assert.deepEqual(schema.params, { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false });
    assert.deepEqual(schema.querystring, { type: "object", properties: { limit: { type: "integer", minimum: 1 } }, required: [], additionalProperties: false });
    assert.deepEqual(Object.keys(schema.response), ["200"]);
    assert.deepEqual(schema.response["200"].properties.data.properties.name, { type: "string" });
});

test("the description is not changed by reading it", function () {
    const before = JSON.stringify(document);
    schemaForRoute({ document: document, route: "/v1/things/{id}", method: "post" });
    assert.equal(JSON.stringify(document), before);
});

test("a route the description does not have stops the start", function () {
    assert.throws(function () {
        schemaForRoute({ document: document, route: "/v1/unknown", method: "get" });
    }, /has no GET \/v1\/unknown/);
    assert.throws(function () {
        schemaForRoute({ document: document, route: "/v1/things/{id}", method: "get" });
    }, /has no GET/);
});

test("a reference that leads back to itself, to nothing or to another file stops the start", function () {
    assert.throws(function () {
        schemaForRoute({ document: document, route: "/v1/loop", method: "get" });
    }, /leads back to itself/);
    assert.throws(function () {
        schemaForRoute({ document: document, route: "/v1/nowhere", method: "get" });
    }, /points to nothing/);
    assert.throws(function () {
        schemaForRoute({ document: document, route: "/v1/elsewhere", method: "get" });
    }, /same document/);
});
