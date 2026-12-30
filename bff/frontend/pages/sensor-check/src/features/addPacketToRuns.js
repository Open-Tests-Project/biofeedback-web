"use strict";

const endRun = require("frontend/pages/sensor-check/src/features/endRun");

/**
 * Feature: adds the intervals of one packet to the runs of a recording.
 * Pure: it changes the runs it is given and gives them back.
 * The intervals are kept as sent, in 1/1024 of a second, the oldest first.
 * A packet with no beat in it changes nothing: no beat happened, and none
 * was left out.
 * @param {Object} inputs
 * @param {Array<Array<number>>} inputs.runs - The runs so far, the last one open
 * @param {Object} inputs.parsed - As parseHeartRatePacket gives it
 * @returns {Array<Array<number>>} The runs
 */
module.exports = function addPacketToRunsFeature(inputs) {

    const runs = inputs.runs;

    //=====================
    // A packet that cannot be read may have brought beats. What comes
    // after it cannot be said to follow what came before, so the run ends.
    //======================
    if (inputs.parsed.ok !== true) {
        return endRun(runs);
    }

    if (inputs.parsed.intervals.length === 0) {
        return runs;
    }
    if (runs.length === 0) {
        runs.push([]);
    }
    const open = runs[runs.length - 1];
    for (const interval of inputs.parsed.intervals) {
        open.push(interval);
    }
    return runs;
};
