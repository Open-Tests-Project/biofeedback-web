"use strict";

const path = require("node:path");
const process = require("node:process");

const http = require(path.resolve(process.cwd(), "backend", "drivers", "http"));
const constants = require(path.resolve(process.cwd(), "constants"));

/**
 * Job: asks the API whether it runs. One request, no judgement.
 * @param {Object} inputs
 * @param {string} inputs.apiUrl - Where the API answers
 * @returns {Promise<{status: number, body: *}>}
 */
module.exports = async function getApiHealthJob(inputs) {
    return http.getJson({ url: inputs.apiUrl + "/v1/health", timeoutMs: constants.API_TIMEOUT_MS });
};
