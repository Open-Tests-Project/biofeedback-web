"use strict";

/**
 * Feature: the values of a record less the first of them, in shares of
 * the largest that leaves. Pure: the record is not changed.
 * It moves and sizes a record, which the spatiotemporal index does to
 * every record anyway, so nothing the index gives is changed by it. It is
 * done for the arithmetic: values that are large and close together keep
 * the digits of what lies between them only when one is taken from the
 * other first, and values as small as a number can be written have
 * squares that cannot be written at all. After it the first value is 0,
 * all lie from -1 to 1 and one of them is 1 or -1.
 * @param {Array<number>} values - A record whose values are not all the same
 * @returns {Array<number>}
 */
module.exports = function steadyRecordFeature(values) {
    const apart = values.map(function (value) {
        return value - values[0];
    });
    let most = 0;
    for (const value of apart) {
        most = Math.max(most, Math.abs(value));
    }
    return apart.map(function (value) {
        return value / most;
    });
};
