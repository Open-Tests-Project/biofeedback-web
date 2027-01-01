"use strict";

/**
 * Feature: the largest of some values less the smallest. Pure.
 * @param {Array<number>} values - One value or more
 * @returns {number}
 */
module.exports = function heightOfFeature(values) {
    let least = values[0];
    let most = values[0];
    for (const value of values) {
        least = Math.min(least, value);
        most = Math.max(most, value);
    }
    return most - least;
};
