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

    //=====================
    // Each page: its path, and the name of its folder under views/,
    // locales/ and frontend/pages/. The links a view may write are the
    // paths named here, handed to every view.
    //======================
    // protocol: the protocol file the page runs, by its name in
    // protocols/, or null for a page that runs none.
    const pages = [
        { path: PATHS.HOME, page: "home", protocol: null },
        { path: PATHS.SENSOR_CHECK, page: "sensor-check", protocol: null },
        { path: PATHS.PACED_BREATHING, page: "paced-breathing", protocol: "paced-breathing-six" },
        { path: PATHS.SPEECH_RECORDING, page: "speech-recording", protocol: null },
        { path: PATHS.SPEECH_MARKS, page: "speech-marks", protocol: null }
    ];
    const links = { home: PATHS.HOME, sensorCheck: PATHS.SENSOR_CHECK, pacedBreathing: PATHS.PACED_BREATHING, speechRecording: PATHS.SPEECH_RECORDING, speechMarks: PATHS.SPEECH_MARKS };

    for (const entry of pages) {
        fastify.get(entry.path, { schema: schema }, async function pageHandler(request, reply) {
            const result = await buildPageService({
                page: entry.page,
                protocol: entry.protocol,
                publicDir: config.PUBLIC_DIR,
                links: links,
                requestedLanguage: request.query.lang,
                acceptLanguage: request.headers["accept-language"]
            });
            if (result.code !== 200) {
                return reply.code(result.code).type("text/plain; charset=utf-8").send(result.message);
            }
            // The language of the page depends on what the browser asked for.
            reply.header("vary", "accept-language");
            reply.header("cache-control", "no-store");
            return reply.view(entry.page + "/index.handlebars", result.data);
        });
    }
};
