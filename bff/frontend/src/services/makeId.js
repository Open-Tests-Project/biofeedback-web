"use strict";

const helpers = require("frontend/helpers");
const makeIdJob = require("frontend/src/jobs/makeId");

/**
 * Service: an id for a session, a UUID. Never throws: a browser that
 * cannot draw one gives none, and a session without an id is not saved.
 * @returns {Object} { ok: true, data: { id } } or { ok: false, message, errors }
 */
module.exports = function makeIdService() {
    try {
        return { ok: true, data: { id: makeIdJob() } };
    } catch (error) {
        return helpers.errorToResult(error, "ID_NOT_MADE");
    }
};
