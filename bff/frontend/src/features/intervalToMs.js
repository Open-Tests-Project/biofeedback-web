"use strict";

/**
 * Feature: an interval of 1/1024 of a second in milliseconds.
 * Exact: 125 / 128 is 1000 / 1024, and a division by 128 loses nothing in
 * a number of this size. What is kept is always the value as sent;
 * milliseconds are worked out where they are shown or added up.
 * @param {number} interval - As the sensor sent it
 * @returns {number}
 */
module.exports = function intervalToMsFeature(interval) {
    return interval * 125 / 128;
};
