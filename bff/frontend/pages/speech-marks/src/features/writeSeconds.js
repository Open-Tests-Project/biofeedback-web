"use strict";

/**
 * Feature: a time on the log's clock as the seconds from the start of
 * the recording that a field holds, to a thousandth. Pure.
 * A field takes a number with a point whatever the page's language is,
 * so this is not written as a sentence's number is.
 * @param {number} ms - A time on the log's clock
 * @param {number} fromMs - The start of the recording on the log's clock
 * @returns {string}
 */
module.exports = function writeSecondsFeature(ms, fromMs) {
    return ((ms - fromMs) / 1000).toFixed(3);
};
