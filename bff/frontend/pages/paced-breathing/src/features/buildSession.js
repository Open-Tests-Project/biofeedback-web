"use strict";

const measureBlock = require("frontend/src/features/measureBlock");

/**
 * Feature: the session file of the breathing that was last shown, made
 * from the page's log, as the shared repository describes the file
 * (open-tests-spec, biofeedback/spec.md, "The session file"). The session
 * runs from the start of the pacer to its end; every time in it is counted
 * from its start. Nothing is guessed: a breathing started without a
 * participant code has no session file, and neither has one that is not
 * over or holds a packet that came by no connection the log knows.
 * @param {Object} inputs
 * @param {Array<Object>} inputs.entries - The log, in order
 * @param {number} inputs.timeOrigin - The moment the log's times are counted from, in milliseconds since 1970
 * @param {Object} inputs.protocol - { document, fileSHA256 }: the protocol file and the hash of its bytes
 * @param {string} inputs.app - What recorded the session
 * @param {string} inputs.appVersion
 * @param {string} inputs.userAgent - What the browser says of itself
 * @returns {Object} { ok: true, session } or { ok: false, reason }
 */
module.exports = function buildSessionFeature(inputs) {

    const entries = inputs.entries;
    let first = -1;
    for (let place = 0; place < entries.length; place += 1) {
        if (entries[place].type === "pacer-started") {
            first = place;
        }
    }
    if (first === -1) {
        return { ok: false, reason: "not-started" };
    }
    const started = entries[first];
    const ended = entries.slice(first + 1).find(function isEnd(entry) {
        return entry.type === "pacer-ended";
    });
    if (ended === undefined) {
        return { ok: false, reason: "not-ended" };
    }
    if (started.participant === null || started.sessionNumber === null) {
        return { ok: false, reason: "no-entry" };
    }
    if (started.sessionId === null) {
        return { ok: false, reason: "no-id" };
    }
    const start = started.t;
    const end = ended.t;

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
            return { ok: false, reason: "packet-without-connection" };
        }
        packets.push({ atMs: entry.t - start, connection: place + 1, bytes: entry.bytes });
    }

    const events = [];
    const phases = [];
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
        }
    }

    const document = inputs.protocol.document;
    const measured = measureBlock({
        packets: packets,
        startedAtMs: 0,
        endedAtMs: end - start,
        share: document.faults.share,
        spreads: document.faults.spreads,
        nearerThan: document.faults.nearerThan
    });
    if (measured.ok !== true) {
        return { ok: false, reason: measured.reason };
    }

    function textOrNone(value) {
        return typeof value === "string" ? value : null;
    }
    const facts = held.length === 0 ? {} : held[0].facts;
    return {
        ok: true,
        session: {
            format: "open-tests/biofeedback-session",
            formatVersion: 1,
            id: started.sessionId,
            participant: started.participant,
            sessionNumber: started.sessionNumber,
            startedAt: new Date(inputs.timeOrigin + start).toISOString(),
            finishedAt: new Date(inputs.timeOrigin + end).toISOString(),
            protocol: { id: document.id, version: document.version, fileSHA256: inputs.protocol.fileSHA256 },
            settings: {
                condition: document.condition,
                bodyPosition: document.bodyPosition,
                sessionsPrescribed: Object.hasOwn(document, "sessionsPrescribed") ? document.sessionsPrescribed : null,
                faults: document.faults,
                blocks: document.blocks
            },
            sensor: {
                manufacturer: textOrNone(facts.manufacturer),
                model: textOrNone(facts.model),
                firmware: textOrNone(facts.firmware)
            },
            environment: { app: inputs.app, appVersion: inputs.appVersion, userAgent: inputs.userAgent },
            connections: connections,
            packets: packets,
            events: events,
            blocks: [{
                id: started.blockId,
                kind: "paced",
                startedAtMs: 0,
                endedAtMs: end - start,
                ended: ended.reason,
                phases: phases,
                outcomes: measured.outcomes
            }]
        }
    };
};
