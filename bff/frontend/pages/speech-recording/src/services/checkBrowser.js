"use strict";

const helpers = require("frontend/helpers");
const readAbilitiesJob = require("frontend/pages/speech-recording/src/jobs/readAbilities");

/**
 * Service: whether this browser can record here. Never throws.
 * @returns {Promise<Object>} { ok: true, data } or { ok: false, message, errors }
 */
module.exports = async function checkBrowserService() {
    try {
        return { ok: true, data: await readAbilitiesJob() };
    } catch (error) {
        return helpers.errorToResult(error, "BROWSER_NOT_READ");
    }
};
