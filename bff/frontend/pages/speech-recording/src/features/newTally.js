"use strict";

/**
 * Feature: the count of one recording, before anything came. Pure.
 * @param {Object} inputs
 * @param {number} inputs.startedAt - When the recording began, performance.now()
 * @returns {Object} The tally
 */
module.exports = function newTallyFeature(inputs) {
    return {
        startedAt: inputs.startedAt,
        lastAt: inputs.startedAt,
        pictures: 0,
        withoutFace: 0,
        notGiven: 0,
        lastPresented: null,
        longestTrackMs: 0,
        windows: 0
    };
};
