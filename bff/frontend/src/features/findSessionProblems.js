"use strict";

const hexToBytes = require("frontend/src/features/hexToBytes");
const findProtocolProblems = require("frontend/src/features/findProtocolProblems");
const measureBlock = require("frontend/src/features/measureBlock");

/**
 * Feature: everything that does not hold together in a session file, as
 * the shared repository describes the file (open-tests-spec,
 * biofeedback/spec.md, "The session file") and names what can be wrong
 * with it (cases/session-file-cases.json). A file with no problem is
 * accepted. The outcomes of every block are worked out again from the
 * file's packets, and a file that says another thing is refused.
 * @param {*} session - The file, read from JSON
 * @returns {Array<Object>} The problems, each with its code and where it is
 */
module.exports = function findSessionProblemsFeature(session) {

    const unreadable = [{ code: "unreadable" }];
    const uuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const moment = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/;
    const sha256 = /^[0-9a-f]{64}$/;
    const events = ["hidden", "shown", "screen-kept", "screen-not-kept"];
    const sessionNumbers = [1, 1000];
    // Of the number itself: two ways of adding the same numbers up differ by less.
    const asCloseAs = 1e-9;
    const counts = ["packets", "refused", "received", "markedCount", "leftOutCount"];
    const measures = ["sdnnMs", "rmssdMs", "differencesOver50", "pnn50", "intervals", "differences", "runs"];
    const notCounts = ["sdnnMs", "rmssdMs", "pnn50", "clockMs", "beatsMs"];

    function isTable(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }
    function isText(value) {
        return typeof value === "string";
    }
    function isTextOrNone(value) {
        return value === null || isText(value);
    }
    function isNumber(value) {
        return typeof value === "number" && Number.isFinite(value);
    }
    function isTime(value) {
        return isNumber(value) && value >= 0;
    }
    function isWhole(value) {
        return isNumber(value) && Math.floor(value) === value;
    }
    function has(table, name) {
        return isTable(table) && Object.hasOwn(table, name);
    }
    function hasAll(table, names) {
        return names.every(function there(name) {
            return has(table, name);
        });
    }
    function isBlank(text) {
        return /^[\t\u200b\p{Zs}]*$/u.test(text);
    }

    if (!isTable(session) || !has(session, "format") || !has(session, "formatVersion")) {
        return unreadable;
    }
    if (!isText(session.format) || typeof session.formatVersion !== "number") {
        return unreadable;
    }
    if (session.format !== "open-tests/biofeedback-session") {
        return [{ code: "notABiofeedbackSession", format: session.format }];
    }
    if (session.formatVersion !== 1) {
        return [{ code: "unsupportedVersion", version: session.formatVersion }];
    }

    //=====================
    // The shape: every field there, and of its kind. A file that fails
    // here is not looked at further.
    //======================
    if (!hasAll(session, ["id", "participant", "sessionNumber", "startedAt", "finishedAt", "protocol", "settings",
        "sensor", "environment", "connections", "packets", "events", "blocks"])) {
        return unreadable;
    }
    if (!isText(session.id) || !uuid.test(session.id) || !isText(session.startedAt) || !moment.test(session.startedAt) ||
        !isText(session.finishedAt) || !moment.test(session.finishedAt) || !isText(session.participant) ||
        !isWhole(session.sessionNumber)) {
        return unreadable;
    }
    const protocol = session.protocol;
    if (!hasAll(protocol, ["id", "version", "fileSHA256"]) || !isText(protocol.fileSHA256) || !sha256.test(protocol.fileSHA256)) {
        return unreadable;
    }
    const sensor = session.sensor;
    if (!hasAll(sensor, ["name", "manufacturer", "model", "firmware"]) || !isTextOrNone(sensor.name) ||
        !isTextOrNone(sensor.manufacturer) || !isTextOrNone(sensor.model) || !isTextOrNone(sensor.firmware)) {
        return unreadable;
    }
    const environment = session.environment;
    if (!hasAll(environment, ["app", "appVersion", "userAgent"]) || !isText(environment.app) || environment.app === "" ||
        !isText(environment.appVersion) || environment.appVersion === "" || !isTextOrNone(environment.userAgent)) {
        return unreadable;
    }
    const settings = session.settings;
    if (!hasAll(settings, ["condition", "bodyPosition", "sessionsPrescribed", "faults", "blocks"]) ||
        !hasAll(settings.faults, ["share", "spreads", "nearerThan"])) {
        return unreadable;
    }
    if (!Array.isArray(session.connections) || !Array.isArray(session.packets) || !Array.isArray(session.events) ||
        !Array.isArray(session.blocks) || session.blocks.length === 0) {
        return unreadable;
    }
    for (const row of session.connections) {
        if (!hasAll(row, ["number", "connectedAtMs", "lostAtMs"]) || !isWhole(row.number) || !isTime(row.connectedAtMs) ||
            !(row.lostAtMs === null || isTime(row.lostAtMs))) {
            return unreadable;
        }
        const battery = has(row, "batteryPercent") ? row.batteryPercent : null;
        if (battery !== null && !(isWhole(battery) && 0 <= battery && battery <= 100)) {
            return unreadable;
        }
    }
    for (const row of session.packets) {
        if (!hasAll(row, ["atMs", "connection", "bytes"]) || !isTime(row.atMs) || !isWhole(row.connection) ||
            row.connection < 1 || hexToBytes(row.bytes) === null) {
            return unreadable;
        }
    }
    for (const row of session.events) {
        if (!hasAll(row, ["atMs", "kind"]) || !isTime(row.atMs) || !events.includes(row.kind)) {
            return unreadable;
        }
    }
    for (const row of session.blocks) {
        if (!hasAll(row, ["id", "kind", "startedAtMs", "endedAtMs", "ended", "outcomes"]) || !isText(row.id) || row.id === "" ||
            !isText(row.kind) || !isTime(row.startedAtMs) || !isTime(row.endedAtMs) ||
            !(row.ended === "finished" || row.ended === "stopped") ||
            !hasAll(row.outcomes, ["measures", "clock"]) || !isTable(row.outcomes.measures) || !isTable(row.outcomes.clock)) {
            return unreadable;
        }
        if (has(row, "phases")) {
            if (!Array.isArray(row.phases)) {
                return unreadable;
            }
            for (const phase of row.phases) {
                if (!hasAll(phase, ["breath", "phase", "drawnAtMs"]) || !isWhole(phase.breath) ||
                    !(phase.phase === "in" || phase.phase === "out") || !isTime(phase.drawnAtMs)) {
                    return unreadable;
                }
            }
        }
    }

    // The settings, with the protocol's id and version, are the protocol
    // file they were copied from: they are asked what that file is asked.
    const inTheSettings = findProtocolProblems({
        format: "open-tests/biofeedback-protocol",
        formatVersion: 1,
        id: protocol.id,
        version: protocol.version,
        name: { en: "the protocol of a session" },
        license: "",
        sources: [],
        condition: settings.condition,
        bodyPosition: settings.bodyPosition,
        sessionsPrescribed: settings.sessionsPrescribed,
        faults: settings.faults,
        blocks: settings.blocks
    });
    if (inTheSettings.length > 0) {
        return [{ code: "settingsRefused", problems: inTheSettings }];
    }

    //=====================
    // What a shape cannot say.
    //======================
    const found = [];
    if (isBlank(session.participant)) {
        found.push({ code: "missingParticipant" });
    }
    if (!(sessionNumbers[0] <= session.sessionNumber && session.sessionNumber <= sessionNumbers[1])) {
        found.push({ code: "sessionNumberOutOfRange", sessionNumber: session.sessionNumber });
    }

    // The connections are numbered from 1, and one is lost before the next is made.
    let ended = 0;
    const byNumber = new Map();
    for (let place = 0; place < session.connections.length; place += 1) {
        const connection = session.connections[place];
        const last = place === session.connections.length - 1;
        if (connection.number !== place + 1 || connection.connectedAtMs < ended || (connection.lostAtMs === null && !last) ||
            (connection.lostAtMs !== null && connection.lostAtMs < connection.connectedAtMs)) {
            found.push({ code: "connectionsOutOfOrder", connection: connection.number });
            break;
        }
        ended = connection.lostAtMs === null ? ended : connection.lostAtMs;
    }
    for (const connection of session.connections) {
        byNumber.set(connection.number, connection);
    }

    let before = 0;
    for (let place = 0; place < session.packets.length; place += 1) {
        if (session.packets[place].atMs < before) {
            found.push({ code: "packetsOutOfOrder", packet: place });
            break;
        }
        before = session.packets[place].atMs;
    }
    for (let place = 0; place < session.packets.length; place += 1) {
        const packet = session.packets[place];
        const connection = byNumber.get(packet.connection);
        if (connection === undefined) {
            found.push({ code: "unknownConnection", packet: place });
            break;
        }
        if (packet.atMs < connection.connectedAtMs || (connection.lostAtMs !== null && packet.atMs > connection.lostAtMs)) {
            found.push({ code: "packetOutsideItsConnection", packet: place });
            break;
        }
    }

    // The blocks that were run are the protocol's first ones, in its
    // order, one after the other, and none follows one that was stopped.
    const asked = settings.blocks;
    const asTheProtocol = session.blocks.length <= asked.length && session.blocks.every(function same(block, place) {
        return block.id === asked[place].id && block.kind === asked[place].kind;
    });
    if (!asTheProtocol) {
        found.push({ code: "blocksNotOfTheProtocol" });
    }
    ended = 0;
    let stopped = false;
    for (const block of session.blocks) {
        if (stopped) {
            found.push({ code: "blockAfterAStoppedOne", block: block.id });
            break;
        }
        if (block.startedAtMs < ended || block.endedAtMs < block.startedAtMs) {
            found.push({ code: "blockTimesOutOfOrder", block: block.id });
            break;
        }
        ended = block.endedAtMs;
        stopped = block.ended === "stopped";
    }

    for (const block of session.blocks) {
        const phases = has(block, "phases") ? block.phases : [];
        if (block.kind !== "paced") {
            if (phases.length > 0) {
                found.push({ code: "phasesInARest", block: block.id });
            }
            continue;
        }
        // The breaths are counted from 1, a breath in comes before its
        // breath out, and each phase is later in the block than the one
        // before, drawn after it and inside the block. A phase that was
        // not drawn is not written: one may be missing, none is there twice.
        const inOrder = phases.every(function turn(phase, place) {
            if (phase.breath < 1) {
                return false;
            }
            if (place === 0) {
                return true;
            }
            const earlier = phases[place - 1];
            return earlier.breath < phase.breath || (earlier.breath === phase.breath && earlier.phase === "in" && phase.phase === "out");
        });
        const inTime = phases.every(function placed(phase, place) {
            return block.startedAtMs <= phase.drawnAtMs && phase.drawnAtMs <= block.endedAtMs &&
                (place === 0 || phases[place - 1].drawnAtMs <= phase.drawnAtMs);
        });
        if (!inOrder || !inTime) {
            found.push({ code: "phasesOutOfOrder", block: block.id });
        }
    }

    if (found.length > 0) {
        return found;
    }

    //=====================
    // The outcomes, looked at only when nothing else is wrong: a count is
    // the number worked out, a measure as close to it as two sums can be,
    // and a measure there is none of is null.
    //======================
    for (const block of session.blocks) {
        const measured = measureBlock({
            packets: session.packets,
            startedAtMs: block.startedAtMs,
            endedAtMs: block.endedAtMs,
            share: settings.faults.share,
            spreads: settings.faults.spreads,
            nearerThan: settings.faults.nearerThan
        });
        const worked = measured.outcomes;
        const flatWorked = Object.assign({}, worked, worked.measures, worked.clock);
        const flatWritten = Object.assign({}, block.outcomes, block.outcomes.measures, block.outcomes.clock);
        for (const answer of counts.concat(measures, ["clockMs", "beatsMs"])) {
            const right = flatWorked[answer];
            const written = Object.hasOwn(flatWritten, answer) ? flatWritten[answer] : undefined;
            let same;
            if (right === null) {
                same = written === null;
            } else if (notCounts.includes(answer)) {
                same = typeof written === "number" && Math.abs(written - right) <= asCloseAs * Math.abs(right);
            } else {
                same = typeof written === "number" && written === right;
            }
            if (!same) {
                found.push({ code: "outcomesNotAsWorkedOut", block: block.id, answer: answer });
                break;
            }
        }
    }
    return found;
};
