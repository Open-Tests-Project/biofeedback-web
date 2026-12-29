"use strict";

const helpers = require("frontend/helpers");
const readBrowserAbilitiesJob = require("frontend/pages/home/src/jobs/readBrowserAbilities");

/**
 * Service: what this browser can do at this address. Never throws.
 * @returns {Promise<Object>} { ok: true, data } or { ok: false, message, errors }
 */
module.exports = async function checkBrowserService() {
    try {
        return { ok: true, data: await readBrowserAbilitiesJob() };
    } catch (error) {
        return helpers.errorToResult(error, "BROWSER_NOT_READ");
    }
};
