"use strict";

/**
 * Feature: the points of a face that the log keeps, out of all the tracker
 * gives, in the order they are asked for. Pure.
 * A point is kept as the tracker gave it: [x, y, z], with x and y as
 * shares of the picture's width and height from its top left corner, and
 * z the tracker's guess of the depth on the scale of x.
 * @param {Object} inputs
 * @param {(Array<Object>|null)} inputs.landmarks - The points of the face,
 *   each { x, y, z }; null when no face was found
 * @param {Array<number>} inputs.points - Which points, by their number
 * @returns {(Array<Array<number>>|null)} null when there is no face
 * @throws {RangeError} When the face has no point of a number asked for
 */
module.exports = function pickPointsFeature(inputs) {
    if (inputs.landmarks === null) {
        return null;
    }
    return inputs.points.map(function pick(number) {
        const point = inputs.landmarks[number];
        if (point === undefined) {
            throw new RangeError("The face has no point " + number);
        }
        return [point.x, point.y, point.z];
    });
};
