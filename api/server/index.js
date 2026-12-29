"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");
const fastifyFactory = require("fastify");

const constants = require(path.resolve(process.cwd(), "constants"));
const apiRoutes = require(path.resolve(process.cwd(), "server", "routes", "api"));
const errorHandler = require(path.resolve(process.cwd(), "server", "errorHandler"));
const notFoundHandler = require(path.resolve(process.cwd(), "server", "notFoundHandler"));
const refuseForeignHostFactory = require(path.resolve(process.cwd(), "server", "hooks", "refuseForeignHost"));

const OPENAPI_FILE = path.resolve(process.cwd(), "server", "openapi", "schema.json");

/**
 * The API with its hooks, routes and handlers, not yet listening.
 * @param {Object} inputs
 * @param {Object} inputs.config - As config.js gives it
 * @returns {Promise<Object>} The Fastify instance
 */
module.exports = async function buildServer(inputs) {

    const config = inputs.config;
    //=====================
    // A request is checked as it was sent. Left to itself the checker would
    // take out the members a schema does not name and turn "1" into 1; here
    // a member that is not expected, or a value of another type, is the
    // caller's mistake and is told (400), not mended.
    //======================
    const fastify = fastifyFactory({
        logger: false,
        ajv: { customOptions: { removeAdditional: false, coerceTypes: false } }
    });

    //=====================
    // A request made for a name that is not this computer's, or one the
    // settings allow, is refused before anything else looks at it: a web
    // page elsewhere can point a name of its own at 127.0.0.1 and so read a
    // local service through the visitor's browser (DNS rebinding).
    //======================
    const allowedHosts = constants.LOCAL_HOSTS.concat(config.ALLOWED_HOSTS);
    fastify.addHook("onRequest", refuseForeignHostFactory(allowedHosts));

    //=====================
    // The description of the API is one file. The routes take from it what
    // a request and an answer must look like, so the description cannot say
    // one thing and the code another.
    //======================
    const openapi = JSON.parse(fs.readFileSync(OPENAPI_FILE, "utf8"));
    await apiRoutes(fastify, openapi);

    fastify.setNotFoundHandler(notFoundHandler);
    fastify.setErrorHandler(errorHandler);

    return fastify;
};
