"use strict";

const distanceInPicture = require("frontend/src/features/distanceInPicture");
const hasExactlyKeys = require("frontend/src/features/hasExactlyKeys");
const isWholeNumber = require("frontend/src/features/isWholeNumber");

const DEPTHS = ["left-out", "counted"];
const PARTS = ["width", "height", "upper", "lower", "left", "right"];
const SIDES = ["width", "height"];
const POINTS = ["upper", "lower", "left", "right"];
// No picture is wider or higher than this, in picture elements.
const LARGEST = 100000;
// No number of a point is further from zero than this.
const FURTHEST = 10;
// A measure of the face shorter than this, in picture elements, is none.
const SMALLEST = 1;

/**
 * Feature: the opening of the lips in one picture: how far apart a point
 * on the upper lip and one on the lower are, in measures of the face.
 * The rule is the one of open-tests-spec, speech/spec.md ("The opening of
 * the lips in one picture", of which docs/speech-spec.md is a copy), and
 * this function is held to that repository's cases
 * (tests/shared/lip-opening-cases.json). Pure: nothing given is changed.
 *
 * The rule does not say which points of a face the four are: the caller
 * names them, and says so beside a result. Nothing is given a default:
 * settings without the depth are refused.
 *
 * @param {Object} settings - { depth }: "left-out" or "counted"
 * @param {Object} picture - { width, height, upper, lower, left, right }:
 *   the size in picture elements and four points, each three numbers;
 *   left and right are the measure of the face
 * @returns {Object} { ok: true, opening, lips, face }, the two distances
 *   in picture elements, or { ok: false, reason } with the reason
 *   "settings", "depth", "picture", "size", "point" or "no-size"
 */
module.exports = function measureLipOpeningFeature(settings, picture) {

    //=====================
    // The refusals, in the order of the shared rule: the settings, that
    // the picture has its parts, its size, its points, and last whether
    // the face has a measure.
    //======================
    if (!hasExactlyKeys(settings, ["depth"])) {
        return { ok: false, reason: "settings" };
    }
    if (!DEPTHS.includes(settings.depth)) {
        return { ok: false, reason: "depth" };
    }
    if (!hasExactlyKeys(picture, PARTS)) {
        return { ok: false, reason: "picture" };
    }
    for (const side of SIDES) {
        if (!isWholeNumber(picture[side]) || picture[side] < 1 || picture[side] > LARGEST) {
            return { ok: false, reason: "size" };
        }
    }
    for (const name of POINTS) {
        const point = picture[name];
        if (!Array.isArray(point) || point.length !== 3) {
            return { ok: false, reason: "point" };
        }
        for (const one of point) {
            if (typeof one !== "number" || !(one >= -FURTHEST && one <= FURTHEST)) {
                return { ok: false, reason: "point" };
            }
        }
    }
    const withDepth = settings.depth === "counted";
    const face = distanceInPicture(picture.left, picture.right, picture.width, picture.height, withDepth);
    if (face < SMALLEST) {
        return { ok: false, reason: "no-size" };
    }

    const lips = distanceInPicture(picture.upper, picture.lower, picture.width, picture.height, withDepth);
    return { ok: true, opening: lips / face, lips: lips, face: face };
};
