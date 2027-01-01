"use strict";

const pickPoints = require("frontend/pages/speech-recording/src/features/pickPoints");

/**
 * Feature: the line of the log for one picture of a recording. Pure.
 * Everything the browser told about the picture is kept beside the points,
 * since which of its times is the right one to hold the sound against is
 * not settled.
 * @param {Object} inputs
 * @param {Object} inputs.picture - As the video driver tells of it
 * @param {Object} inputs.found - { landmarks, matrix } as the face tracker gives it
 * @param {Array<number>} inputs.points - Which points the log keeps
 * @param {number} inputs.trackMs - How long finding the face took
 * @returns {Object}
 */
module.exports = function pictureLineFeature(inputs) {
    return {
        type: "picture",
        t: inputs.picture.at,
        presented: inputs.picture.presented,
        captureTime: inputs.picture.captureTime,
        presentationTime: inputs.picture.presentationTime,
        mediaTime: inputs.picture.mediaTime,
        width: inputs.picture.width,
        height: inputs.picture.height,
        trackMs: inputs.trackMs,
        points: pickPoints({ landmarks: inputs.found.landmarks, points: inputs.points }),
        matrix: inputs.found.matrix
    };
};
