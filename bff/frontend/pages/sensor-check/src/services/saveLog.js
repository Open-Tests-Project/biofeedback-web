"use strict";

const helpers = require("frontend/helpers");
const buildLog = require("frontend/pages/sensor-check/src/features/buildLog");
const saveFileJob = require("frontend/pages/sensor-check/src/jobs/saveFile");

/**
 * Service: hands the log of the check to the person as a file. Never throws.
 * The file's name holds the day and time the page was opened, so that two
 * logs do not take each other's place.
 * @param {Object} inputs - As buildLog takes them
 * @returns {Object} { ok: true, data: { name } } or { ok: false, message, errors }
 */
module.exports = function saveLogService(inputs) {
    try {
        const stamp = inputs.openedAt.replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "");
        const name = "sensor-check-" + stamp + ".jsonl";
        saveFileJob({ name: name, text: buildLog(inputs), type: "application/x-ndjson" });
        return { ok: true, data: { name: name } };
    } catch (error) {
        return helpers.errorToResult(error, "LOG_NOT_SAVED");
    }
};
