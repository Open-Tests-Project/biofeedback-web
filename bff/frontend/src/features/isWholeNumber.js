"use strict";

/**
 * Feature: whether a value is a whole number as the shared rules mean it:
 * a number with no fraction, however a file wrote it. 10.0 in a file is
 * the number 10 once it is read, and is one; 10.5, the text "10", true and
 * false are not. Pure.
 * @param {*} value - Anything a file of JSON can hold
 * @returns {boolean}
 */
module.exports = function isWholeNumberFeature(value) {
    // Number.isInteger is false for whatever is not a number: it turns nothing into one.
    return Number.isInteger(value);
};
