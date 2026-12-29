"use strict";

/**
 * Feature: the figures of a tally as the page shows them. Pure.
 * A figure that cannot be worked out yet is null, never zero: "no gap
 * measured" is not "a gap of nothing".
 * @param {Object} tally - As newTally makes it and addPacketToTally fills it
 * @returns {Object}
 */
module.exports = function summarizeTallyFeature(tally) {

    //=====================
    // The middle of the times between packets: half are shorter, half are
    // longer. With an even count, the mean of the two in the middle. The
    // middle is shown, not the mean, because one long silence would move
    // the mean and say nothing about the usual pace.
    //======================
    const gaps = tally.gapsMs.slice().sort(function ascending(a, b) {
        return a - b;
    });
    let median = null;
    if (gaps.length > 0) {
        const half = Math.floor(gaps.length / 2);
        median = gaps.length % 2 === 1 ? gaps[half] : (gaps[half - 1] + gaps[half]) / 2;
    }

    return {
        packets: tally.packets,
        refused: tally.refused,
        packetsWhileHidden: tally.packetsWhileHidden,
        intervals: tally.intervals,
        packetsByIntervals: tally.packetsByIntervals.slice(),
        gapMedianMs: median,
        gapShortestMs: gaps.length > 0 ? gaps[0] : null,
        gapLongestMs: gaps.length > 0 ? gaps[gaps.length - 1] : null,
        // How long the beats after the first packet add up to, against how
        // long the clock says it was: the two agree when no beat was lost.
        beatsMs: tally.packets > 1 ? tally.intervalsMsAfterFirst : null,
        clockMs: tally.packets > 1 ? tally.lastAt - tally.firstAt : null
    };
};
