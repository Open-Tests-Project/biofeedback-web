"use strict";

const path = require("node:path");
const process = require("node:process");

const jsonFile = require(path.resolve(process.cwd(), "backend", "drivers", "jsonFile"));

/**
 * Job: the version of the pages, as their package says. A file a page
 * saves names it, so that what wrote the file is known later.
 * @returns {Promise<string>}
 */
module.exports = async function readAppVersionJob() {
    const described = await jsonFile.read(path.resolve(process.cwd(), "package.json"));
    return described.version;
};
