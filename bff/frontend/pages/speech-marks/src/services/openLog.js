"use strict";

const helpers = require("frontend/helpers");
const parseLog = require("frontend/pages/speech-marks/src/features/parseLog");
const fingerprintBytesJob = require("frontend/pages/speech-marks/src/jobs/fingerprintBytes");
const readFileJob = require("frontend/pages/speech-marks/src/jobs/readFile");

/**
 * Service: reads a file the person chose as a saved speech recording.
 * Never throws. The file is read in the browser and goes nowhere.
 * @param {Object} inputs
 * @param {File} inputs.file - What the person chose
 * @returns {Object} { ok: true, data: { name, sha256, log } }, the log as
 *   parseLog gives it, or { ok: false, message, errors }: the message is
 *   parseLog's reason, or FILE_NOT_READ
 */
module.exports = async function openLogService(inputs) {
    try {
        const read = await readFileJob(inputs.file);
        const parsed = parseLog(read.text);
        if (!parsed.ok) {
            return { ok: false, message: parsed.reason, errors: [] };
        }
        return { ok: true, data: { name: read.name, sha256: await fingerprintBytesJob(read.bytes), log: parsed.data } };
    } catch (error) {
        return helpers.errorToResult(error, "FILE_NOT_READ");
    }
};
