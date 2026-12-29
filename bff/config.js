"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

//=====================
// The settings of the server of the pages, read once from the environment.
// A .env file beside package.json is read first when there is one.
//======================
const envFile = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envFile)) {
    process.loadEnvFile(envFile);
}

//=====================
// A value that is not a port or not an address stops the start: a wrong
// setting must not become the default without a word.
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

function readUrl(name, fallback) {
    const text = process.env[name] || fallback;
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error(name + " is not an http or https address: " + text);
    }
    return text.replace(/\/+$/, "");
}

function readList(name) {
    return (process.env[name] || "").split(",").map(function trim(item) {
        return item.trim().toLowerCase();
    }).filter(Boolean);
}

module.exports = {
    IS_PROD: process.env.NODE_ENV === "production",
    HOST: process.env.HOST || "127.0.0.1",
    PORT: readPort("PORT", 4300),
    API_URL: readUrl("API_URL", "http://127.0.0.1:4310"),
    ALLOWED_HOSTS: readList("ALLOWED_HOSTS"),
    PUBLIC_DIR: path.resolve(process.cwd(), "public")
};
