"use strict";

/**
 * Feature: the name of the file that holds the video and the sound of a
 * recording: the log's own name, then which recording of the log it is,
 * and an ending that says the kind of file. Pure.
 * A kind that is neither MP4 nor WebM, which the page does not ask for,
 * is named after WebM's family (Matroska).
 * @param {Object} inputs
 * @param {string} inputs.openedAt - When the page was opened, ISO 8601
 * @param {number} inputs.number - Which recording of the page, from 1
 * @param {string} inputs.mimeType - The kind of file, as the recorder says it
 * @returns {string}
 */
module.exports = function videoFileNameFeature(inputs) {
    const stamp = inputs.openedAt.replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "");
    let ending = "mkv";
    if (inputs.mimeType.startsWith("video/mp4")) {
        ending = "mp4";
    } else if (inputs.mimeType.startsWith("video/webm")) {
        ending = "webm";
    }
    return "speech-recording-" + stamp + "-" + inputs.number + "." + ending;
};
