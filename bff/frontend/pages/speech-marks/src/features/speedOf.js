"use strict";

/**
 * Feature: how fast a signal changes, from each sample to the next: the
 * change over the time between the two, a second as the measure of time,
 * placed halfway between them. Pure.
 * @param {Array<Array<number>>} samples - [time in ms, value], the
 *   earliest first
 * @returns {Array<Array<number>>} One fewer than the samples
 */
module.exports = function speedOfFeature(samples) {
    const speeds = [];
    for (let place = 1; place < samples.length; place += 1) {
        const earlier = samples[place - 1];
        const later = samples[place];
        speeds.push([(earlier[0] + later[0]) / 2, (later[1] - earlier[1]) / (later[0] - earlier[0]) * 1000]);
    }
    return speeds;
};
