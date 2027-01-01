"use strict";

/**
 * Feature: counts one window of sound of a recording. Changes the tally
 * it is given.
 * @param {Object} inputs
 * @param {Object} inputs.tally - As newTally gives it
 * @param {Object} inputs.window - As the loudness driver tells of it
 * @returns {Object} The tally
 */
module.exports = function addWindowToTallyFeature(inputs) {
    const tally = inputs.tally;
    tally.windows += 1;
    tally.lastAt = Math.max(tally.lastAt, inputs.window.receivedAt);
    return tally;
};
