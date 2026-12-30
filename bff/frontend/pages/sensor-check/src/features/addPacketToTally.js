"use strict";

/**
 * Feature: counts one packet into the tally of a connection. Pure: it
 * changes the tally it is given and gives it back.
 * The tally is what the check of a sensor is about: how often packets
 * come and how many beats each brings. Whether the beats add up to the
 * time that passed is the matter of addPacketToSpans.
 * @param {Object} inputs
 * @param {Object} inputs.tally - As newTally makes it
 * @param {number} inputs.receivedAt - When the packet arrived, in milliseconds
 * @param {Object} inputs.parsed - As parseHeartRatePacket gives it
 * @param {boolean} inputs.hidden - Whether the page was hidden when it arrived
 * @returns {Object} The tally
 */
module.exports = function addPacketToTallyFeature(inputs) {

    const tally = inputs.tally;

    //=====================
    // The time since the packet before, whatever the packet holds: a
    // packet that cannot be read still arrived.
    //======================
    if (tally.lastAt !== null) {
        tally.gapsMs.push(inputs.receivedAt - tally.lastAt);
    }
    tally.lastAt = inputs.receivedAt;
    tally.packets += 1;
    if (inputs.hidden === true) {
        tally.packetsWhileHidden += 1;
    }

    if (inputs.parsed.ok !== true) {
        tally.refused += 1;
        return tally;
    }

    const count = inputs.parsed.intervals.length;
    tally.intervals += count;
    tally.packetsByIntervals[Math.min(count, 3)] += 1;
    return tally;
};
