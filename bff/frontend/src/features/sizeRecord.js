"use strict";

const spreadOf = require("frontend/src/features/spreadOf");
const steadyRecord = require("frontend/src/features/steadyRecord");
const sumOf = require("frontend/src/features/sumOf");

/**
 * Feature: the values of a record with their mean taken away, in spreads
 * of their own. Pure: the record is not changed.
 * @param {Array<number>} values - A record whose values are not all the same
 * @param {boolean} oneLess - How the spread is divided, as in spreadOf
 * @returns {Array<number>}
 */
module.exports = function sizeRecordFeature(values, oneLess) {
    const steady = steadyRecord(values);
    const mean = sumOf(steady) / steady.length;
    const own = spreadOf(steady, oneLess);
    return steady.map(function (value) {
        return (value - mean) / own;
    });
};
