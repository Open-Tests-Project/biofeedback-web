"use strict";

const path = require("node:path");
const process = require("node:process");

const getApiHealthJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "getApiHealth"));

/**
 * Service: whether the API runs, and which version it is.
 * The page is given only what it shows (the service's name and version),
 * rebuilt here member by member: whatever else an answer holds stays here.
 * @param {Object} inputs
 * @param {string} inputs.apiUrl - Where the API answers, from the settings
 * @param {Object} inputs.payload - Nothing is needed
 * @returns {Promise<{code: number, data?: Object, message?: string}>}
 */
module.exports = async function getApiHealthService(inputs) {

    let answer;
    try {
        answer = await getApiHealthJob({ apiUrl: inputs.apiUrl });
    } catch (error) {
        return { code: 502, message: "API_NOT_REACHED" };
    }

    const body = answer.body;
    const understood = answer.status === 200 &&
        body !== null && typeof body === "object" && body.code === 200 &&
        body.data !== null && typeof body.data === "object" &&
        typeof body.data.service === "string" && typeof body.data.version === "string";
    if (!understood) {
        return { code: 502, message: "API_ANSWER_NOT_UNDERSTOOD" };
    }

    return { code: 200, data: { service: body.data.service, version: body.data.version } };
};
