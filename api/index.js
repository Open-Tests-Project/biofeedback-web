"use strict";

const path = require("node:path");
const process = require("node:process");

const config = require(path.resolve(process.cwd(), "config"));
const buildServer = require(path.resolve(process.cwd(), "server", "index"));

//=====================
// Starts the API. Everything it does is put together in server/index.js,
// which the tests build as well, without listening on a port.
//======================
async function start() {
    const server = await buildServer({ config: config });
    await server.listen({ host: config.HOST, port: config.PORT });
    console.log("biofeedback-api listens on http://" + config.HOST + ":" + server.server.address().port);
}

start().catch(function stop(error) {
    console.error(error);
    process.exit(1);
});
