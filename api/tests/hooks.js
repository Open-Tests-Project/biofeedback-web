"use strict";

const path = require("node:path");
const process = require("node:process");
const { BeforeAll, AfterAll, setWorldConstructor } = require("@cucumber/cucumber");

const buildServer = require(path.resolve(process.cwd(), "server", "index"));

//=====================
// The features speak to the API as a program outside it does: over HTTP, on
// a port the system chooses, so that a run never meets an API that is
// already running on this computer.
//======================
const shared = { server: null, url: null };

BeforeAll(async function startTheApi() {
    shared.server = await buildServer({ config: { IS_PROD: false, HOST: "127.0.0.1", PORT: 0, ALLOWED_HOSTS: [] } });
    await shared.server.listen({ host: "127.0.0.1", port: 0 });
    shared.url = "http://127.0.0.1:" + shared.server.server.address().port;
});

AfterAll(async function stopTheApi() {
    await shared.server.close();
});

setWorldConstructor(function World() {
    this.apiUrl = function apiUrl() {
        return shared.url;
    };
    this.answer = null;
});
