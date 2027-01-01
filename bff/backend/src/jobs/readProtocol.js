"use strict";

const path = require("node:path");
const process = require("node:process");
const protocolFile = require(path.resolve(process.cwd(), "backend", "drivers", "protocolFile"));

/**
 * Job: the protocol file a page runs, from the folder protocols/, which
 * holds copies of the shared repository's (open-tests-spec,
 * biofeedback/definitions).
 * @param {Object} inputs
 * @param {string} inputs.id - The name of the file, without ".json"
 * @returns {Promise<(Object|null)>} { document, fileSHA256 }, or null when there is no such file
 */
module.exports = async function readProtocolJob(inputs) {
    const read = await protocolFile.read(path.resolve(process.cwd(), "protocols", inputs.id + ".json"));
    if (read === null) {
        return null;
    }
    return { document: JSON.parse(read.text), fileSHA256: read.sha256 };
};
