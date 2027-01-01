"use strict";

/**
 * Feature: the session file of the session that was last run, as the
 * shared repository describes the file (open-tests-spec,
 * biofeedback/spec.md, "The session file"). Pure. It is what readBreathing
 * read of the log, with whose session it is and what it was run from.
 * Nothing is guessed: a session started without a participant code has no
 * session file, and neither has one the log could not be read for.
 * @param {Object} inputs
 * @param {Object} inputs.read - As readBreathing gives it
 * @param {number} inputs.timeOrigin - The moment the log's times are counted from, in milliseconds since 1970
 * @param {Object} inputs.protocol - { document, fileSHA256 }: the protocol file and the hash of its bytes
 * @param {string} inputs.app - What recorded the session
 * @param {string} inputs.appVersion
 * @param {string} inputs.userAgent - What the browser says of itself
 * @returns {Object} { ok: true, session } or { ok: false, reason }
 */
module.exports = function buildSessionFeature(inputs) {

    const read = inputs.read;
    const started = read.started;
    if (started === null) {
        return { ok: false, reason: read.reason };
    }
    // Whose session it is comes before what went wrong with it: without a
    // participant code no file was asked for.
    if (started.participant === null || started.sessionNumber === null) {
        return { ok: false, reason: "no-entry" };
    }
    if (started.sessionId === null) {
        return { ok: false, reason: "no-id" };
    }
    if (read.ok !== true) {
        return { ok: false, reason: read.reason };
    }

    const document = inputs.protocol.document;
    const data = read.data;
    return {
        ok: true,
        session: {
            format: "open-tests/biofeedback-session",
            formatVersion: 1,
            id: started.sessionId,
            participant: started.participant,
            sessionNumber: started.sessionNumber,
            startedAt: new Date(inputs.timeOrigin + data.startT).toISOString(),
            finishedAt: new Date(inputs.timeOrigin + data.endT).toISOString(),
            protocol: { id: document.id, version: document.version, fileSHA256: inputs.protocol.fileSHA256 },
            settings: {
                condition: document.condition,
                bodyPosition: document.bodyPosition,
                sessionsPrescribed: Object.hasOwn(document, "sessionsPrescribed") ? document.sessionsPrescribed : null,
                faults: document.faults,
                blocks: document.blocks
            },
            sensor: data.sensor,
            environment: { app: inputs.app, appVersion: inputs.appVersion, userAgent: inputs.userAgent },
            connections: data.connections,
            packets: data.packets,
            events: data.events,
            blocks: data.blocks
        }
    };
};
