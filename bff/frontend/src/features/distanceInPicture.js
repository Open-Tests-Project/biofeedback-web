"use strict";

/**
 * Feature: how far apart two points of a picture are, in picture
 * elements. Pure.
 * A point is three numbers as a program that follows faces gives them:
 * across the picture as a share of its width, down as a share of its
 * height, and deep in the measure of the width. One number is taken from
 * the other before anything is multiplied.
 * @param {Array<number>} here - One point
 * @param {Array<number>} there - The other
 * @param {number} width - The picture's width in picture elements
 * @param {number} height - Its height
 * @param {boolean} withDepth - Whether the depth is in the distance
 * @returns {number}
 */
module.exports = function distanceInPictureFeature(here, there, width, height, withDepth) {
    const across = (here[0] - there[0]) * width;
    const down = (here[1] - there[1]) * height;
    const deep = withDepth ? (here[2] - there[2]) * width : 0;
    return Math.hypot(across, down, deep);
};
