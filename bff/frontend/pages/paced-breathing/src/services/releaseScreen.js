"use strict";

const helpers = require("frontend/helpers");
const letScreenGoJob = require("frontend/pages/paced-breathing/src/jobs/letScreenGo");

/**
 * Service: lets the screen go again. Never throws.
 * @param {Object} inputs
 * @param {Object} inputs.hold - As holdScreen gave it
 * @returns {Promise<Object>} { ok: true, data } or { ok: false, message, errors }
 */
module.exports = async function releaseScreenService(inputs) {
    try {
        await letScreenGoJob(inputs.hold);
        return { ok: true, data: {} };
    } catch (error) {
        return helpers.errorToResult(error, "SCREEN_NOT_LET_GO");
    }
};
