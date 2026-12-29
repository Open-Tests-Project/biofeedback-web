"use strict";

const path = require("node:path");
const process = require("node:process");

const { PATHS } = require(path.resolve(process.cwd(), "backend", "constants"));
const buildPageService = require(path.resolve(process.cwd(), "backend", "src", "services", "buildPage"));

//=====================
// The pages. A route hands the service what the request says (which
// language is asked for) and what the settings say (where the build is),
// and renders the view with what the service gives. A page that cannot be
// built is answered in plain words, since there is no page to say it in.
//======================
module.exports = async function webRoutes(fastify, config) {

    const schema = {
        querystring: {
            type: "object",
            properties: { lang: { type: "string", maxLength: 16 } }
        }
    };

    fastify.get(PATHS.HOME, { schema: schema }, async function homeHandler(request, reply) {
        const result = await buildPageService({
            page: "home",
            publicDir: config.PUBLIC_DIR,
            requestedLanguage: request.query.lang,
            acceptLanguage: request.headers["accept-language"]
        });
        if (result.code !== 200) {
            return reply.code(result.code).type("text/plain; charset=utf-8").send(result.message);
        }
        // The language of the page depends on what the browser asked for.
        reply.header("vary", "accept-language");
        reply.header("cache-control", "no-store");
        return reply.view("home/index.handlebars", result.data);
    });
};
