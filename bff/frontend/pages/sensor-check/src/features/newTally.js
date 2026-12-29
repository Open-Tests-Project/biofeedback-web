"use strict";

/**
 * Feature: the tally of a connection before its first packet. Pure.
 * packetsByIntervals counts packets by the beats they brought: none, one,
 * two, three or more.
 * @returns {Object}
 */
module.exports = function newTallyFeature() {
    return {
        packets: 0,
        refused: 0,
        packetsWhileHidden: 0,
        intervals: 0,
        intervalsMsAfterFirst: 0,
        packetsByIntervals: [0, 0, 0, 0],
        firstAt: null,
        lastAt: null,
        gapsMs: []
    };
};
