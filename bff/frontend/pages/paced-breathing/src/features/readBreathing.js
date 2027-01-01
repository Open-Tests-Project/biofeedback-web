"use strict";

const measureBlock = require("frontend/src/features/measureBlock");
const planBlocks = require("frontend/pages/paced-breathing/src/features/planBlocks");

/**
 * Feature: the session that was last run, read from the page's log: its
 * connections, its packets, what happened to the page, and its blocks with
 * what the shared rules give for each. Pure. What the page says at the end
 * and the session file are both taken from this, so that they cannot say
 * two things.
 *
 * The session runs from the start of the pacer to its end, and every time
 * is counted from its start. A block begins when the protocol says, and
 * ends when its time is over or when the session was stopped, whichever
 * came first; a block the session never reached is not among them. Nothing
 * is guessed: a session that is not over, or that holds a packet that came
 * by no connection the log knows, is not read.
 *
 * @param {Object} inputs
 * @param {Array<Object>} inputs.entries - The log, in order
 * @param {*} inputs.document - The protocol file the session was run from
 * @returns {Object} { ok: true, started, data: { startT, endT, endedBy,
 *   connectionsLost, sensor, connections, packets, events, blocks } } with
 *   started the log's entry of the start, startT and endT on the log's
 *   clock and the rest as a session file holds them; or { ok: false,
 *   reason, started } with started null when the log has no start
 */
module.exports = function readBreathingFeature(inputs) {

    const entries = inputs.entries;
    let first = -1;
    for (let place = 0; place < entries.length; place += 1) {
        if (entries[place].type === "pacer-started") {
            first = place;
        }
    }
    if (first === -1) {
        return { ok: false, reason: "not-started", started: null };
    }
    const started = entries[first];
    const ended = entries.slice(first + 1).find(function isEnd(entry) {
        return entry.type === "pacer-ended";
    });
    if (ended === undefined) {
        return { ok: false, reason: "not-ended", started: started };
    }
    const plan = planBlocks({ document: inputs.document });
    if (plan.ok !== true) {
        return { ok: false, reason: plan.reason, started: started };
    }

    const start = started.t;
    const end = ended.t;
    const elapsed = end - start;

    //=====================
    // The connections: one begins where the log says "connected" and ends
    // where it says the connection was lost or the person disconnected.
    // Those that held at some moment of the session are its connections,
    // numbered from 1.
    //======================
    const all = [];
    let open = null;
    for (const entry of entries) {
        if (entry.type === "connected") {
            open = { from: entry.t, to: null, facts: entry };
            all.push(open);
        } else if ((entry.type === "lost" || entry.type === "disconnected") && open !== null) {
            open.to = entry.t;
            open = null;
        }
    }
    const held = all.filter(function inTheSession(connection) {
        return connection.from <= end && (connection.to === null || connection.to >= start);
    });
    const connections = held.map(function written(connection, place) {
        const battery = connection.facts.batteryPercent;
        return {
            number: place + 1,
            connectedAtMs: Math.max(0, connection.from - start),
            lostAtMs: connection.to === null || connection.to > end ? null : connection.to - start,
            batteryPercent: Number.isInteger(battery) && battery >= 0 && battery <= 100 ? battery : null
        };
    });

    const packets = [];
    for (const entry of entries) {
        if (entry.type !== "packet" || entry.t < start || entry.t > end) {
            continue;
        }
        const place = held.findIndex(function holds(connection) {
            return connection.from <= entry.t && (connection.to === null || entry.t <= connection.to);
        });
        if (place === -1) {
            return { ok: false, reason: "packet-without-connection", started: started };
        }
        packets.push({ atMs: entry.t - start, connection: place + 1, bytes: entry.bytes });
    }

    const events = [];
    const phases = [];
    let connectionsLost = 0;
    for (const entry of entries) {
        if (entry.t < start || entry.t > end) {
            continue;
        }
        if (entry.type === "visibility") {
            events.push({ atMs: entry.t - start, kind: entry.state === "visible" ? "shown" : "hidden" });
        } else if (entry.type === "screen") {
            events.push({ atMs: entry.t - start, kind: entry.kept === true ? "screen-kept" : "screen-not-kept" });
        } else if (entry.type === "phase") {
            phases.push({ breath: entry.breath, phase: entry.phase, drawnAtMs: entry.t - start });
        } else if (entry.type === "lost") {
            connectionsLost += 1;
        }
    }

    //=====================
    // The blocks that were run. The first always was; another was when
    // the session went on past its start.
    //======================
    const blocks = [];
    for (const planned of plan.data.blocks) {
        if (blocks.length > 0 && !(planned.startMs < elapsed)) {
            break;
        }
        const stopped = elapsed < planned.endMs;
        const block = {
            id: planned.id,
            kind: planned.kind,
            startedAtMs: planned.startMs,
            endedAtMs: stopped ? elapsed : planned.endMs,
            ended: stopped ? ended.reason : "finished"
        };
        if (planned.kind === "paced") {
            // A phase is drawn inside its block: the pacer is asked where
            // it is with the same clock that times the drawing.
            block.phases = phases.filter(function ofThisBlock(phase) {
                return block.startedAtMs <= phase.drawnAtMs && phase.drawnAtMs < planned.endMs;
            });
        }
        const measured = measureBlock({
            packets: packets,
            startedAtMs: block.startedAtMs,
            endedAtMs: block.endedAtMs,
            share: plan.data.share,
            spreads: plan.data.spreads,
            nearerThan: plan.data.nearerThan
        });
        if (measured.ok !== true) {
            return { ok: false, reason: measured.reason, started: started };
        }
        block.outcomes = measured.outcomes;
        blocks.push(block);
    }

    function textOrNone(value) {
        return typeof value === "string" ? value : null;
    }
    const facts = held.length === 0 ? {} : held[0].facts;

    return {
        ok: true,
        started: started,
        data: {
            startT: start,
            endT: end,
            // A session that ran its whole time went on to its end, also when
            // Stop was pressed before the page had drawn that it was over.
            endedBy: elapsed >= plan.data.totalMs ? "finished" : ended.reason,
            connectionsLost: connectionsLost,
            // The name the strap announces itself by, and what it says of
            // itself: of the first connection of the session.
            sensor: {
                name: textOrNone(facts.name),
                manufacturer: textOrNone(facts.manufacturer),
                model: textOrNone(facts.model),
                firmware: textOrNone(facts.firmware)
            },
            connections: connections,
            packets: packets,
            events: events,
            blocks: blocks
        }
    };
};
