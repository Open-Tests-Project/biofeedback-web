"use strict";

// A window with no sound at all is written as this many decibels, and not
// as the endless depth its logarithm would be.
const FLOOR = 1e-9;

/**
 * Feature: the loudness of the voice over a recording, for the eye: one
 * sample for each window of sound, in decibels below the loudest the
 * microphone can give. Pure.
 *
 * A window's own time is the count of its first sample over the sound's
 * rate, on the sound's clock. It is brought to the page's clock by what
 * the browser said of the two at the start of the recording (the first
 * "clock" line). How exactly a sound and a picture stand to each other is
 * not settled by any rule: this is a help to see where a phrase was said,
 * and no measure is taken from it. Where the log has no such line, the
 * time the window reached the page is taken.
 *
 * @param {Object} recording - As parseLog gives it
 * @returns {Array<Array<number>>} Samples [time in ms, decibels]
 */
module.exports = function loudnessSignalFeature(recording) {
    const clock = recording.clocks.find(function told(line) {
        return typeof line.performanceTime === "number" && typeof line.contextTime === "number";
    });
    const ownClock = clock !== undefined && typeof recording.sampleRate === "number" && recording.sampleRate > 0;
    const samples = [];
    for (const one of recording.windows) {
        if (typeof one.rms !== "number") {
            continue;
        }
        const time = ownClock && typeof one.frame === "number"
            ? one.frame / recording.sampleRate * 1000 + clock.performanceTime - clock.contextTime * 1000
            : one.t;
        samples.push([time, 20 * Math.log10(Math.max(one.rms, FLOOR))]);
    }
    return samples;
};
