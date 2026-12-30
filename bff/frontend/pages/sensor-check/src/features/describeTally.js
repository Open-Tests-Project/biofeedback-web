"use strict";

/**
 * Feature: the figures of a check as the page shows them, line by line.
 * Pure. Each line is { textKey, values }; a number is rounded here for the
 * eye and written in the page's language by the page.
 * @param {Object} inputs
 * @param {Object} inputs.summary - As summarizeTally gives it
 * @param {Object} inputs.clock - As beatsAgainstClock gives it
 * @param {number} inputs.connectionsLost - How often the connection was lost
 * @returns {Object} Line name to { textKey, values }
 */
module.exports = function describeTallyFeature(inputs) {

    const summary = inputs.summary;
    const unknown = { textKey: "sensor_unknown", values: {} };

    function count(value) {
        return { textKey: "sensor_count_value", values: { value: value } };
    }

    // Whole milliseconds for a time between packets, a tenth of a second
    // for a time that is counted in seconds.
    function ms(value) {
        return Math.round(value);
    }
    function seconds(value) {
        return Math.round(value / 100) / 10;
    }

    return {
        packets: count(summary.packets),
        refused: count(summary.refused),
        hidden: count(summary.packetsWhileHidden),
        intervals: count(summary.intervals),
        lost: count(inputs.connectionsLost),
        between: summary.gapMedianMs === null ? unknown : {
            textKey: "sensor_between_value",
            values: { median: ms(summary.gapMedianMs), shortest: ms(summary.gapShortestMs), longest: ms(summary.gapLongestMs) }
        },
        perPacket: summary.packets - summary.refused === 0 ? unknown : {
            textKey: "sensor_per_packet_value",
            values: {
                none: summary.packetsByIntervals[0], one: summary.packetsByIntervals[1],
                two: summary.packetsByIntervals[2], more: summary.packetsByIntervals[3]
            }
        },
        covered: inputs.clock.clockMs === null ? unknown : {
            textKey: "sensor_covered_value",
            values: { beats: seconds(inputs.clock.beatsMs), clock: seconds(inputs.clock.clockMs) }
        }
    };
};
