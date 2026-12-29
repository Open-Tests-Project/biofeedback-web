"use strict";

const helpers = require("frontend/helpers");
const getApiHealthJob = require("frontend/pages/home/src/jobs/getApiHealth");

/**
 * Service: whether the API runs. Never throws.
 * @returns {Promise<Object>} { ok: true, data } or { ok: false, message, errors }
 */
module.exports = async function checkApiService() {
    try {
        return helpers.envelopeToResult(await getApiHealthJob());
    } catch (error) {
        return helpers.errorToResult(error, "SERVER_NOT_REACHED");
    }
};
