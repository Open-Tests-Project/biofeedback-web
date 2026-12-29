"use strict";

const path = require("node:path");
const process = require("node:process");
const fastifyFactory = require("fastify");
const fastifyStatic = require("@fastify/static");
const fastifyView = require("@fastify/view");

const constants = require(path.resolve(process.cwd(), "constants"));
const { PATHS } = require(path.resolve(process.cwd(), "backend", "constants"));
const handlebarsFactory = require(path.resolve(process.cwd(), "backend", "handlebars"));
const webRoutes = require(path.resolve(process.cwd(), "backend", "routes", "web"));
const apiRoutes = require(path.resolve(process.cwd(), "backend", "routes", "api"));
const errorHandler = require(path.resolve(process.cwd(), "backend", "errorHandler"));
const notFoundHandler = require(path.resolve(process.cwd(), "backend", "notFoundHandler"));
const refuseForeignHostFactory = require(path.resolve(process.cwd(), "backend", "hooks", "refuseForeignHost"));

/**
 * The server of the pages with its hooks, routes and handlers, not yet
 * listening.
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
    // page elsewhere can point a name of its own at 127.0.0.1 and so reach
    // a local server through the visitor's browser (DNS rebinding).
    //======================
    const allowedHosts = constants.LOCAL_HOSTS.concat(config.ALLOWED_HOSTS);
    fastify.addHook("onRequest", refuseForeignHostFactory(allowedHosts));

    //=====================
    // The pages are Handlebars templates under views/, inside one layout.
    // What the browser loads (scripts and styles made by webpack) is served
    // from the folder of the build.
    //======================
    await fastify.register(fastifyView, {
        engine: { handlebars: handlebarsFactory() },
        root: path.resolve(process.cwd(), "views"),
        layout: "layout.handlebars"
    });
    await fastify.register(fastifyStatic, {
        root: config.PUBLIC_DIR,
        prefix: PATHS.PUBLIC,
        // A file's name holds a mark of its content, so a name never changes
        // what it gives and the browser may keep it.
        immutable: true,
        maxAge: "365d"
    });

    await webRoutes(fastify, config);
    await apiRoutes(fastify, config);

    fastify.setNotFoundHandler(notFoundHandler);
    fastify.setErrorHandler(errorHandler);

    return fastify;
};
