"use strict";

const path = require("node:path");
const process = require("node:process");

const { PATHS } = require(path.resolve(process.cwd(), "server", "constants"));
const schemaForRoute = require(path.resolve(process.cwd(), "server", "openapi", "schemaForRoute"));
const getHealthService = require(path.resolve(process.cwd(), "src", "system", "services", "getHealth"));

//=====================
// The routes of the API. A route does three things and no more: it takes
// its schema from the description, hands the service what the service
// needs, and sends the service's answer with the answer's own code.
//======================
module.exports = async function apiRoutes(fastify, openapi) {

    const healthSchema = schemaForRoute({ document: openapi, route: PATHS.HEALTH, method: "get" });

    fastify.get(PATHS.HEALTH, { schema: healthSchema }, async function getHealthHandler(request, reply) {
        const result = await getHealthService({});
        return reply.code(result.code).send(result);
    });
};
