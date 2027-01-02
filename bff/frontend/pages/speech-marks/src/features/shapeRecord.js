"use strict";

const sizeRecord = require("frontend/src/features/sizeRecord");
const steadyRecord = require("frontend/src/features/steadyRecord");
const stretchRecord = require("frontend/src/features/stretchRecord");

/**
 * Feature: one repetition as the spatiotemporal index compares it with
 * the others: brought to the stated number of points and to its own
 * size, in the order the settings say. Pure: the record is not changed.
 * It is made with the same functions the shared rule is made of
 * (measureSpatiotemporalIndex), to be drawn: the index itself is worked
 * out by that rule and not from this. A test holds the two together: the
 * spread across these shapes, at the rule's points, is the rule's own.
 * @param {Array<number>} values - A record the shared rule does not refuse
 * @param {Object} index - The settings of the index
 * @returns {Array<number>} As many values as the settings' points
 */
module.exports = function shapeRecordFeature(values, index) {
    const oneLess = index.divisor === "one-less";
    if (index.order === "time-first") {
        return sizeRecord(stretchRecord(steadyRecord(values), index.points), oneLess);
    }
    return stretchRecord(sizeRecord(values, oneLess), index.points);
};
