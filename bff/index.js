"use strict";

const path = require("node:path");
const process = require("node:process");

const config = require(path.resolve(process.cwd(), "config"));
const buildServer = require(path.resolve(process.cwd(), "backend", "index"));

//=====================
// Starts the server of the pages. Everything it does is put together in
// backend/index.js, which the tests build as well.
//======================
async function start() {
    const server = await buildServer({ config: config });
    await server.listen({ host: config.HOST, port: config.PORT });
    console.log("biofeedback-bff listens on http://" + config.HOST + ":" + server.server.address().port);
}

start().catch(function stop(error) {
    console.error(error);
    process.exit(1);
});
