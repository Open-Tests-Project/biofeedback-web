"use strict";

const hexToBytes = require("frontend/src/features/hexToBytes");
const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const addPacketToRuns = require("frontend/src/features/addPacketToRuns");
const endRun = require("frontend/src/features/endRun");
const addPacketToSpans = require("frontend/src/features/addPacketToSpans");
const endSpan = require("frontend/src/features/endSpan");
const measureRuns = require("frontend/src/features/measureRuns");
const beatsAgainstClock = require("frontend/src/features/beatsAgainstClock");

/**
 * Feature: the outcomes of one block of a session, as the shared
 * repository describes them (open-tests-spec, biofeedback/spec.md, "The
 * outcomes of a block"). The block's packets are those that arrived from
 * the moment it began and before the moment it ended. A run of intervals
 * ends where a packet is refused and where the next packet came by another
 * connection; the beats are held against the clock connection by
 * connection, and a refused packet holds no interval for that.
 * @param {Object} inputs
 * @param {Array<Object>} inputs.packets - The session's packets in the order of arrival: { atMs, connection, bytes } with the bytes as a session file writes them
 * @param {number} inputs.startedAtMs - When the block began
 * @param {number} inputs.endedAtMs - When the block ended
 * @param {number} inputs.share - The three numbers of the rules on faults
 * @param {number} inputs.spreads
 * @param {number} inputs.nearerThan
 * @returns {Object} { ok: true, outcomes } or { ok: false, reason }
 */
module.exports = function measureBlockFeature(inputs) {

    const runs = [];
    const spans = [];
    let count = 0;
    let refused = 0;
    let connection = null;
    for (const packet of inputs.packets) {
        if (!(inputs.startedAtMs <= packet.atMs && packet.atMs < inputs.endedAtMs)) {
            continue;
        }
        const bytes = hexToBytes(packet.bytes);
        if (bytes === null) {
            return { ok: false, reason: "bytes" };
        }
        count += 1;
        if (connection !== null && packet.connection !== connection) {
            // The connection was lost and made again: what comes after
            // does not follow what came before.
            endRun(runs);
            endSpan(spans);
        }
        connection = packet.connection;
        const parsed = parseHeartRatePacket(bytes);
        if (parsed.ok !== true) {
            refused += 1;
        }
        addPacketToRuns({ runs: runs, parsed: parsed });
        addPacketToSpans({ spans: spans, receivedAt: packet.atMs, parsed: parsed });
    }

    const measured = measureRuns({ runs: runs, share: inputs.share, spreads: inputs.spreads, nearerThan: inputs.nearerThan });
    if (measured.ok !== true) {
        return { ok: false, reason: measured.reason };
    }
    return {
        ok: true,
        outcomes: {
            packets: count,
            refused: refused,
            received: measured.received,
            markedCount: measured.markedCount,
            leftOutCount: measured.leftOutCount,
            measures: measured.measures,
            clock: beatsAgainstClock(spans)
        }
    };
};
