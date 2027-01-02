"use strict";

const helpers = require("frontend/helpers");
const buildMarksFile = require("frontend/pages/speech-marks/src/features/buildMarksFile");
const saveFileJob = require("frontend/src/jobs/saveFile");

/**
 * Service: hands the marks to the person as a file. Never throws.
 * The file is named after the recording's own: "speech-recording-…" gives
 * "speech-marks-…", with the number of the recording in the file, so that
 * the marks of two recordings do not take each other's place. A recording
 * file that was renamed gives its name with "marks-" before it.
 * @param {Object} inputs - As buildMarksFile takes them
 * @returns {Object} { ok: true, data: { name } } or { ok: false, message, errors }
 */
module.exports = function saveMarksService(inputs) {
    try {
        const stem = inputs.file.name.replace(/\.[A-Za-z0-9]+$/, "");
        const named = stem.startsWith("speech-recording-") ? stem.replace("speech-recording-", "speech-marks-") : "marks-" + stem;
        const name = named + "-" + inputs.recording.number + ".json";
        saveFileJob({ name: name, text: buildMarksFile(inputs), type: "application/json" });
        return { ok: true, data: { name: name } };
    } catch (error) {
        return helpers.errorToResult(error, "MARKS_NOT_SAVED");
    }
};
