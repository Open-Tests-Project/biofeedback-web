"use strict";

/**
 * Feature: how many samples a window of sound has, from how many samples
 * a second the sound runs at and how many windows a second are wanted.
 * Pure.
 * A window is a whole number of samples, so that the windows follow one
 * another with none left over: at a rate the number of windows does not
 * divide, nothing is measured.
 * @param {Object} inputs
 * @param {number} inputs.sampleRate
 * @param {number} inputs.windowsASecond
 * @returns {number}
 * @throws {RangeError} When the windows do not divide the rate
 */
module.exports = function windowSamplesFeature(inputs) {
    const samples = inputs.sampleRate / inputs.windowsASecond;
    if (!Number.isInteger(samples) || samples < 1) {
        throw new RangeError("No whole window at " + inputs.sampleRate + " samples a second");
    }
    return samples;
};
