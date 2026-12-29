"use strict";

const path = require("node:path");
const process = require("node:process");

const packageFile = require(path.resolve(process.cwd(), "drivers", "packageFile"));
const constants = require(path.resolve(process.cwd(), "constants"));

/**
 * Job: which service this is and which version, as its package says.
 * @returns {Promise<{service: string, version: string}>}
 */
module.exports = async function readServiceInfoJob() {
    const described = await packageFile.read();
    return { service: constants.SERVICE_NAME, version: described.version };
};
