"use strict";

const helpers = require("frontend/helpers");
const keepScreenOnJob = require("frontend/pages/paced-breathing/src/jobs/keepScreenOn");

/**
 * Service: keeps the screen on while the circle is shown. Never throws: a
 * browser that cannot do it, or will not now, is answered as such, and the
 * breathing goes on.
 * @returns {Promise<Object>} { ok: true, data: { hold } } or { ok: false, message, errors }
 */
module.exports = async function holdScreenService() {
    try {
        return { ok: true, data: { hold: await keepScreenOnJob() } };
    } catch (error) {
        return helpers.errorToResult(error, "SCREEN_NOT_KEPT");
    }
};
