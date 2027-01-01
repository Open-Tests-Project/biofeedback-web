"use strict";

const sumOf = require("frontend/src/features/sumOf");

/**
 * Feature: the standard deviation of some values, divided as the caller
 * says: by one less than their number, or by their number. Pure.
 * @param {Array<number>} values - Two values or more
 * @param {boolean} oneLess - Whether the sum of squares is divided by one
 *   less than the number of values
 * @returns {number}
 */
module.exports = function spreadOfFeature(values, oneLess) {
    const mean = sumOf(values) / values.length;
    const squares = values.map(function (value) {
        return (value - mean) * (value - mean);
    });
    return Math.sqrt(sumOf(squares) / (oneLess ? values.length - 1 : values.length));
};
