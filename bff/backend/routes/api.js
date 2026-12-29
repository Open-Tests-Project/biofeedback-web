"use strict";

const path = require("node:path");
const process = require("node:process");

const { PATHS, ACTIONS } = require(path.resolve(process.cwd(), "backend", "constants"));
const refuseForeignOrigin = require(path.resolve(process.cwd(), "backend", "hooks", "refuseForeignOrigin"));
const getApiHealthService = require(path.resolve(process.cwd(), "backend", "src", "services", "getApiHealth"));

//=====================
// The one path the pages ask through: POST /api/action/<action>.
// What the server knows by itself (here, where the API is) is handed to a
// service beside the payload, never mixed into it; and the payload is what
// the page sent under "payload", with the members each action names. A
// member the action does not name is not passed on.
//======================
module.exports = async function apiRoutes(fastify, config) {

    const schema = {
        params: {
            type: "object",
            required: ["action"],
            properties: { action: { type: "string", pattern: "^[A-Za-z]{1,64}$" } }
        },
        body: {
            type: "object",
            properties: { payload: { type: "object" } },
            additionalProperties: false
        }
    };

    fastify.post(PATHS.ACTION, { schema: schema, onRequest: refuseForeignOrigin }, async function actionHandler(request, reply) {

        let result;
        switch (request.params.action) {
        case ACTIONS.GET_API_HEALTH:
            result = await getApiHealthService({ apiUrl: config.API_URL, payload: {} });
            break;
        default:
            result = { code: 404, message: "UNKNOWN_ACTION" };
        }

        reply.header("cache-control", "no-store");
        return reply.code(result.code).send(result);
    });
};
