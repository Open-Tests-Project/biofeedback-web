"use strict";

const helpers = require("frontend/helpers");
const findSessionProblems = require("frontend/src/features/findSessionProblems");
const saveFileJob = require("frontend/src/jobs/saveFile");

/**
 * Service: hands a session file to the person as a file. Never throws.
 * The session is held to the shared rules first, and one they refuse is
 * not saved: a file this page writes is one every reader accepts. The
 * file's name holds the day and time the session began.
 * @param {Object} inputs
 * @param {Object} inputs.session - As buildSession gives it
 * @returns {Object} { ok: true, data: { name } } or { ok: false, message, errors }
 */
module.exports = function saveSessionService(inputs) {
    try {
        const problems = findSessionProblems(inputs.session);
        if (problems.length > 0) {
            return { ok: false, message: "SESSION_REFUSED", errors: problems };
        }
        const stamp = inputs.session.startedAt.replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "");
        const name = "biofeedback-session-" + stamp + ".json";
        saveFileJob({ name: name, text: JSON.stringify(inputs.session, null, 1) + "\n", type: "application/json" });
        return { ok: true, data: { name: name } };
    } catch (error) {
        return helpers.errorToResult(error, "SESSION_NOT_SAVED");
    }
};
