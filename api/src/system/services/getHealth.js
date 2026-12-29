"use strict";

const path = require("node:path");
const process = require("node:process");

const readServiceInfoJob = require(path.resolve(process.cwd(), "src", "system", "jobs", "readServiceInfo"));

/**
 * Service: says that the API runs and which version it is.
 * A service is what a route calls. It answers with the envelope
 * { code, data?, message?, errors? } and lets no error out.
 * @param {Object} payload - Nothing is needed
 * @returns {Promise<{code: number, data?: Object, message?: string}>}
 */
module.exports = async function getHealthService(payload) {
    try {
        const info = await readServiceInfoJob();
        return { code: 200, data: info };
    } catch (error) {
        console.error(JSON.stringify({ level: "error", event: "SERVICE_ERROR", service: "getHealth", message: String(error.message).slice(0, 500) }));
        return { code: 500, message: "The API failed" };
    }
};
