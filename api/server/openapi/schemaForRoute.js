"use strict";

//=====================
// What Fastify checks for one route, taken from the description of the API
// (an OpenAPI document): the body and the query of the request, and the
// answers by their code. A route that the description does not have stops
// the start, so a route cannot exist without being described.
//======================

/**
 * @param {Object} inputs
 * @param {Object} inputs.document - The OpenAPI document
 * @param {string} inputs.route - A path as the document writes it
 * @param {string} inputs.method - "get", "post", ...
 * @returns {Object} A Fastify route schema
 */
module.exports = function schemaForRoute(inputs) {

    const document = inputs.document;
    const operation = document.paths && document.paths[inputs.route] && document.paths[inputs.route][inputs.method];
    if (!operation) {
        throw new Error("The description of the API has no " + inputs.method.toUpperCase() + " " + inputs.route);
    }

    //=====================
    // A "$ref" points into the same document ("#/components/schemas/Name").
    // It is replaced by what it points to, since Fastify is given one route's
    // schema and not the document. A reference that leads back to itself
    // would never end, so it stops the start.
    //======================
    function resolve(node, seen) {
        if (Array.isArray(node)) {
            return node.map(function each(item) {
                return resolve(item, seen);
            });
        }
        if (node === null || typeof node !== "object") {
            return node;
        }
        if (typeof node.$ref === "string") {
            if (!node.$ref.startsWith("#/")) {
                throw new Error("Only references into the same document are read: " + node.$ref);
            }
            if (seen.includes(node.$ref)) {
                throw new Error("The reference " + node.$ref + " leads back to itself");
            }
            let target = document;
            for (const part of node.$ref.slice(2).split("/")) {
                target = target === undefined || target === null ? undefined : target[part];
            }
            if (target === undefined) {
                throw new Error("The reference " + node.$ref + " points to nothing");
            }
            return resolve(target, seen.concat(node.$ref));
        }
        const copy = {};
        for (const key of Object.keys(node)) {
            copy[key] = resolve(node[key], seen);
        }
        return copy;
    }

    function jsonSchemaOf(content) {
        const json = content && content["application/json"];
        return json && json.schema ? resolve(json.schema, []) : undefined;
    }

    const schema = {};

    const body = jsonSchemaOf(operation.requestBody && operation.requestBody.content);
    if (body) {
        schema.body = body;
    }

    //=====================
    // The parameters of the query and of the path become one object each,
    // as Fastify wants them.
    //======================
    for (const place of [["query", "querystring"], ["path", "params"]]) {
        const parameters = (operation.parameters || []).filter(function inPlace(parameter) {
            return parameter.in === place[0];
        });
        if (parameters.length > 0) {
            const properties = {};
            const required = [];
            for (const parameter of parameters) {
                properties[parameter.name] = resolve(parameter.schema || {}, []);
                if (parameter.required === true) {
                    required.push(parameter.name);
                }
            }
            schema[place[1]] = { type: "object", properties: properties, required: required, additionalProperties: false };
        }
    }

    const response = {};
    for (const code of Object.keys(operation.responses || {})) {
        const answer = jsonSchemaOf(operation.responses[code].content);
        if (answer) {
            response[code] = answer;
        }
    }
    if (Object.keys(response).length > 0) {
        schema.response = response;
    }

    return schema;
};
