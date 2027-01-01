"use strict";

/**
 * Feature: everything that is wrong with a protocol file, as the shared
 * repository describes the file (open-tests-spec, biofeedback/spec.md, "The
 * protocol file") and names what can be wrong with it
 * (cases/definition-cases.json). A file with no problem is accepted.
 * Nothing is given a value when the file leaves it out.
 * @param {*} document - The file, read from JSON
 * @returns {Array<Object>} The problems, each with its code and where it is
 */
module.exports = function findProtocolProblemsFeature(document) {

    const unreadable = [{ code: "unreadable" }];
    const conditions = ["pacer-only"];
    const bodyPositions = ["sitting", "reclining", "lying", "standing"];
    const kinds = ["rest", "paced"];
    const waysGiven = ["sight"];
    const seconds = [10, 3600];
    const breathMs = [1000, 30000];
    const sessions = [1, 1000];
    const mostBlocks = 100;
    const faultNumbers = { share: [1, 100], spreads: [1, 100], nearerThan: [1, 1000] };

    function isTable(value) {
        return value !== null && typeof value === "object" && !Array.isArray(value);
    }
    function isText(value) {
        return typeof value === "string";
    }
    // A whole number; 300.0 is one too.
    function isWhole(value) {
        return typeof value === "number" && Number.isFinite(value) && Math.floor(value) === value;
    }
    function has(table, name) {
        return Object.hasOwn(table, name);
    }
    // Nothing but spaces: a tab, a space of any width, a zero-width space.
    function isBlank(text) {
        return /^[\t\u200b\p{Zs}]*$/u.test(text);
    }
    function within(value, limits) {
        return limits[0] <= value && value <= limits[1];
    }

    if (!isTable(document) || !has(document, "format") || !has(document, "formatVersion")) {
        return unreadable;
    }
    if (!isText(document.format) || typeof document.formatVersion !== "number") {
        return unreadable;
    }
    if (document.format !== "open-tests/biofeedback-protocol") {
        return [{ code: "notABiofeedbackProtocol", format: document.format }];
    }
    if (document.formatVersion !== 1) {
        return [{ code: "unsupportedVersion", version: document.formatVersion }];
    }

    //=====================
    // The shape: every field there, and of its kind. A file that fails
    // here is not looked at further.
    //======================
    for (const name of ["id", "version", "license", "condition", "bodyPosition"]) {
        if (!has(document, name) || !isText(document[name])) {
            return unreadable;
        }
    }
    if (!has(document, "name") || !isTable(document.name) || !Object.values(document.name).every(isText)) {
        return unreadable;
    }
    if (!has(document, "sources") || !Array.isArray(document.sources) || !document.sources.every(isText)) {
        return unreadable;
    }
    // Left out or null: the protocol names no number of sessions.
    const prescribed = has(document, "sessionsPrescribed") ? document.sessionsPrescribed : null;
    if (prescribed !== null && !isWhole(prescribed)) {
        return unreadable;
    }
    if (!has(document, "faults") || !isTable(document.faults)) {
        return unreadable;
    }
    for (const number of Object.keys(faultNumbers)) {
        if (!has(document.faults, number) || !isWhole(document.faults[number])) {
            return unreadable;
        }
    }
    if (!has(document, "blocks") || !Array.isArray(document.blocks)) {
        return unreadable;
    }
    const blocks = [];
    for (const written of document.blocks) {
        if (!isTable(written) || !has(written, "id") || !isText(written.id) || !has(written, "kind") ||
            !isText(written.kind) || !has(written, "seconds") || !isWhole(written.seconds)) {
            return unreadable;
        }
        if (has(written, "label") && written.label !== null && !isText(written.label)) {
            return unreadable;
        }
        const block = { id: written.id, kind: written.kind, seconds: written.seconds, pacer: null, misplaced: null };
        const pacer = has(written, "pacer") ? written.pacer : null;
        if (block.kind === "paced") {
            if (pacer === null) {
                block.misplaced = "pacedWithoutPacer";
            } else {
                if (!isTable(pacer) || !has(pacer, "inMs") || !isWhole(pacer.inMs) || !has(pacer, "outMs") ||
                    !isWhole(pacer.outMs) || !has(pacer, "given") || !isText(pacer.given)) {
                    return unreadable;
                }
                block.pacer = { inMs: pacer.inMs, outMs: pacer.outMs, given: pacer.given };
            }
        } else if (block.kind === "rest" && has(written, "pacer")) {
            block.misplaced = "restWithPacer";
        }
        blocks.push(block);
    }

    //=====================
    // What a shape cannot say.
    //======================
    const found = [];
    if (isBlank(document.id)) {
        found.push({ code: "missingID" });
    }
    if (isBlank(document.version)) {
        found.push({ code: "missingVersion" });
    }
    if (Object.keys(document.name).length === 0) {
        found.push({ code: "missingName" });
    }
    for (const language of Object.keys(document.name)) {
        if (isBlank(document.name[language])) {
            found.push({ code: "missingName", language: language });
        }
    }
    if (!conditions.includes(document.condition)) {
        found.push({ code: "unknownCondition", condition: document.condition });
    }
    if (!bodyPositions.includes(document.bodyPosition)) {
        found.push({ code: "unknownBodyPosition", bodyPosition: document.bodyPosition });
    }
    if (prescribed !== null && !within(prescribed, sessions)) {
        found.push({ code: "sessionsOutOfRange", sessions: prescribed });
    }
    for (const number of Object.keys(faultNumbers)) {
        if (!within(document.faults[number], faultNumbers[number])) {
            found.push({ code: "faultNumberOutOfRange", number: number, value: document.faults[number] });
        }
    }

    if (blocks.length === 0) {
        found.push({ code: "noBlocks" });
    }
    if (blocks.length > mostBlocks) {
        found.push({ code: "tooManyBlocks", blocks: blocks.length });
    }
    // Two ids that differ only in how an accented letter is stored are one id.
    const seen = new Set();
    for (const block of blocks) {
        const name = block.id.normalize("NFC");
        if (isBlank(block.id)) {
            found.push({ code: "missingBlockID" });
        } else if (seen.has(name)) {
            found.push({ code: "repeatedBlock", block: block.id });
        }
        seen.add(name);

        // A block of a kind the format does not name is asked nothing else.
        if (!kinds.includes(block.kind)) {
            found.push({ code: "unknownKind", block: block.id, kind: block.kind });
            continue;
        }
        if (!within(block.seconds, seconds)) {
            found.push({ code: "secondsOutOfRange", block: block.id, seconds: block.seconds });
        }
        if (block.misplaced !== null) {
            found.push({ code: block.misplaced, block: block.id });
        }
        if (block.pacer === null) {
            continue;
        }
        if (!waysGiven.includes(block.pacer.given)) {
            found.push({ code: "unknownWayGiven", block: block.id, given: block.pacer.given });
        }
        let timed = true;
        for (const part of ["inMs", "outMs"]) {
            if (!within(block.pacer[part], breathMs)) {
                found.push({ code: "breathOutOfRange", block: block.id, part: part, ms: block.pacer[part] });
                timed = false;
            }
        }
        // Said only of a block whose times are themselves right.
        if (timed && within(block.seconds, seconds) && block.seconds * 1000 < block.pacer.inMs + block.pacer.outMs) {
            found.push({ code: "shorterThanABreath", block: block.id });
        }
    }
    return found;
};
