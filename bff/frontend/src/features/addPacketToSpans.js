"use strict";

/**
 * Feature: counts one packet into the spans of a recording, which the
 * beats against the clock are taken from. Pure: it changes the spans it
 * is given and gives them back.
 * A span is one connection as that figure sees it
 * (docs/biofeedback-spec.md, "The beats against the clock"): its packets
 * that hold at least one interval, each with when it arrived and what its
 * intervals add up to, in 1/1024 of a second as sent. A packet with no
 * beat in it is not one of them, and neither is one that cannot be read:
 * what that one held is missing from the beats, which is what the figure
 * is there to show.
 * @param {Object} inputs
 * @param {Array<Array<Object>>} inputs.spans - The spans so far, the last one open
 * @param {number} inputs.receivedAt - When the packet arrived, in milliseconds
 * @param {Object} inputs.parsed - As parseHeartRatePacket gives it
 * @returns {Array<Array<Object>>} The spans
 */
module.exports = function addPacketToSpansFeature(inputs) {

    const spans = inputs.spans;
    if (inputs.parsed.ok !== true || inputs.parsed.intervals.length === 0) {
        return spans;
    }

    let units = 0;
    for (const interval of inputs.parsed.intervals) {
        units += interval;
    }
    if (spans.length === 0) {
        spans.push([]);
    }
    spans[spans.length - 1].push({ at: inputs.receivedAt, units: units });
    return spans;
};
