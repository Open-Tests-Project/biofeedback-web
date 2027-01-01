"use strict";

/**
 * Feature: a record on a stated number of points, the first and the last
 * where they were, each point on the straight line between the two values
 * around it. Pure: the record is not changed.
 * Point j of P, counted from 0, lies at j × (n − 1) / (P − 1) along a
 * record of n values. The whole part of that says which value it follows,
 * and it is taken in whole numbers, so that no rounding decides between
 * one value and the next.
 * @param {Array<number>} record - Two values or more
 * @param {number} points - How many points, a whole number from 2
 * @returns {Array<number>}
 */
module.exports = function stretchRecordFeature(record, points) {
    const last = record.length - 1;
    const onPoints = [];
    for (let point = 0; point < points; point += 1) {
        const rest = (point * last) % (points - 1);
        const before = (point * last - rest) / (points - 1);
        if (rest === 0) {
            onPoints.push(record[before]);
        } else {
            onPoints.push(record[before] + (record[before + 1] - record[before]) * (rest / (points - 1)));
        }
    }
    return onPoints;
};
