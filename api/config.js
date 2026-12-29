"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

//=====================
// The settings of the API, read once from the environment.
// A .env file beside package.json is read first when there is one, so that
// the API starts with no setting at all and a value is changed in one place.
//======================
const envFile = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envFile)) {
    process.loadEnvFile(envFile);
}

//=====================
// A port is a whole number from 0 to 65535 (0 lets the system choose).
// A value that is not one stops the start: a wrong port must not become the
// default without a word.
//======================
function readPort(name, fallback) {
    const text = process.env[name];
    if (text === undefined || text === "") {
        return fallback;
    }
    const port = Number(text);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error(name + " is not a port: " + text);
    }
    return port;
}

function readList(name) {
    return (process.env[name] || "").split(",").map(function trim(item) {
        return item.trim().toLowerCase();
    }).filter(Boolean);
}

module.exports = {
    IS_PROD: process.env.NODE_ENV === "production",
    HOST: process.env.HOST || "127.0.0.1",
    PORT: readPort("PORT", 4310),
    ALLOWED_HOSTS: readList("ALLOWED_HOSTS")
};
