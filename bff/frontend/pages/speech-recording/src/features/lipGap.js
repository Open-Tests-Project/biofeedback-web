"use strict";

/**
 * Feature: how far apart the lips are in one picture, for the eye: the
 * height between the middle of the upper lip's inner edge (point 13 of the
 * tracker's face) and that of the lower lip's (point 14), in percent of
 * the picture's height. Pure.
 * It is what the page shows while a person looks whether the camera sees
 * the mouth move. It is not a measure of the project: nearer the camera
 * the same mouth gives more. The log keeps the points, not this.
 * @param {(Array<Object>|null)} landmarks - The points of the face, each
 *   { x, y, z }; null when no face was found
 * @returns {(number|null)} null when there is no face
 */
module.exports = function lipGapFeature(landmarks) {
    if (landmarks === null) {
        return null;
    }
    return (landmarks[14].y - landmarks[13].y) * 100;
};
