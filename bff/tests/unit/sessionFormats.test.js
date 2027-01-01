"use strict";

// The protocol file and the session file, held to the cases of the shared
// repository (open-tests-spec, biofeedback/cases), of which the files of
// tests/shared are copies: what is wrong with a protocol file, what is
// wrong with a session file, and the outcomes of every block of a session
// that is accepted.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const hexToBytes = require("frontend/src/features/hexToBytes");
const bytesToHex = require("frontend/src/features/bytesToHex");
const findProtocolProblems = require("frontend/src/features/findProtocolProblems");
const findSessionProblems = require("frontend/src/features/findSessionProblems");
const measureBlock = require("frontend/src/features/measureBlock");

function read(...place) {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), ...place), "utf8"));
}

const protocolCases = read("tests", "shared", "definition-cases.json");
const sessionCases = read("tests", "shared", "session-file-cases.json");
const protocols = {
    "paced-breathing-six": read("protocols", "paced-breathing-six.json"),
    "examples/rest-paced-rest": read("tests", "shared", "examples", "rest-paced-rest.json"),
    "examples/paced-alone": read("tests", "shared", "examples", "paced-alone.json"),
    "examples/a-short-session": read("tests", "shared", "examples", "a-short-session.json")
};
const sessions = {
    "a-short-session": read("tests", "shared", "sessions", "a-short-session.json"),
    "a-session-with-trouble": read("tests", "shared", "sessions", "a-session-with-trouble.json")
};

// A JSON Pointer (RFC 6901) as the cases use it: the members on the way.
function steps(pointer) {
    return pointer.split("/").slice(1).map(function plain(step) {
        return step.replace(/~1/g, "/").replace(/~0/g, "~");
    });
}

// The file a case describes: the text itself, or a copy of what it starts
// from with its changes made in order. undefined for a text that is not JSON.
function build(one, bases) {
    if (Object.hasOwn(one, "text")) {
        try {
            return JSON.parse(one.text);
        } catch (error) {
            assert.ok(error instanceof SyntaxError);
            return undefined;
        }
    }
    assert.ok(Object.hasOwn(bases, one.base), one.name + ": it starts from " + one.base);
    const document = structuredClone(bases[one.base]);
    for (const change of one.changes) {
        const way = steps(Object.hasOwn(change, "set") ? change.set : change.remove);
        const last = way.pop();
        let holder = document;
        for (const step of way) {
            holder = holder[step];
        }
        if (Object.hasOwn(change, "set")) {
            holder[last] = structuredClone(change.to);
        } else if (Array.isArray(holder)) {
            holder.splice(Number(last), 1);
        } else {
            delete holder[last];
        }
    }
    return document;
}

// The problems in any order, as the cases say.
function inOrder(problems) {
    return problems.map(function written(problem) {
        return JSON.stringify(problem, Object.keys(problem).sort());
    }).sort();
}

test("the copies are the files of cases this test was written for", function () {
    assert.equal(protocolCases.format, "open-tests/biofeedback-protocol-cases");
    assert.equal(protocolCases.formatVersion, 1);
    assert.ok(protocolCases.cases.length >= 90);
    assert.equal(sessionCases.format, "open-tests/biofeedback-session-cases");
    assert.equal(sessionCases.formatVersion, 1);
    assert.ok(sessionCases.cases.length >= 105);
});

test("the protocol the app comes with and the three examples are accepted", function () {
    for (const name of Object.keys(protocols)) {
        assert.deepEqual(findProtocolProblems(protocols[name]), [], name);
    }
});

test("every case of a protocol file has the problems written for it, and no other", function () {
    let refused = 0;
    for (const one of protocolCases.cases) {
        const document = build(one, protocols);
        const found = document === undefined ? [{ code: "unreadable" }] : findProtocolProblems(document);
        assert.deepEqual(inOrder(found), inOrder(one.problems), one.name);
        refused += found.length > 0 ? 1 : 0;
    }
    assert.ok(refused >= 66);
});

test("the two sessions of the shared repository are accepted", function () {
    for (const name of Object.keys(sessions)) {
        assert.deepEqual(findSessionProblems(sessions[name]), [], name);
    }
});

test("every case of a session file has the problems written for it, and no other", function () {
    let refused = 0;
    for (const one of sessionCases.cases) {
        const document = build(one, sessions);
        const found = document === undefined ? [{ code: "unreadable" }] : findSessionProblems(document);
        // A problem in the settings holds the protocol's own problems.
        const flat = function flat(problems) {
            return inOrder(problems.map(function inner(problem) {
                return Object.hasOwn(problem, "problems") ?
                    Object.assign({}, problem, { problems: inOrder(problem.problems).join(" ") }) : problem;
            }));
        };
        assert.deepEqual(flat(found), flat(one.problems), one.name);
        refused += found.length > 0 ? 1 : 0;
    }
    assert.ok(refused >= 77);
});

function near(value, expected, where) {
    if (expected === null) {
        assert.equal(value, null, where);
        return;
    }
    assert.equal(typeof value, "number", where);
    assert.ok(Math.abs(value - expected) <= 1e-9 * Math.abs(expected), where + ": " + value + " is not " + expected);
}

test("the outcomes of every block of every session that is accepted are those written in it", function () {
    let blocks = 0;
    const accepted = sessionCases.cases.filter(function accepts(one) {
        return one.problems.length === 0;
    });
    assert.ok(accepted.length >= 27);
    for (const one of accepted) {
        const session = build(one, sessions);
        for (const block of session.blocks) {
            const measured = measureBlock({
                packets: session.packets,
                startedAtMs: block.startedAtMs,
                endedAtMs: block.endedAtMs,
                share: session.settings.faults.share,
                spreads: session.settings.faults.spreads,
                nearerThan: session.settings.faults.nearerThan
            });
            const where = one.name + ", " + block.id;
            assert.equal(measured.ok, true, where);
            const found = measured.outcomes;
            const written = block.outcomes;
            assert.deepEqual(Object.keys(found).sort(), ["clock", "leftOutCount", "markedCount", "measures", "packets", "received", "refused"], where);
            for (const count of ["packets", "refused", "received", "markedCount", "leftOutCount"]) {
                assert.equal(found[count], written[count], where + ", " + count);
            }
            for (const count of ["differencesOver50", "intervals", "differences", "runs"]) {
                assert.equal(found.measures[count], written.measures[count], where + ", " + count);
            }
            for (const measure of ["sdnnMs", "rmssdMs", "pnn50"]) {
                near(found.measures[measure], written.measures[measure], where + ", " + measure);
            }
            near(found.clock.clockMs, written.clock.clockMs, where + ", the clock");
            near(found.clock.beatsMs, written.clock.beatsMs, where + ", the beats");
            blocks += 1;
        }
    }
    assert.ok(blocks >= 60);
});

test("a block's packets are those from its start and before its end, and the numbers of the rules are asked for", function () {
    const packets = [
        { atMs: 999.9, connection: 1, bytes: "10 40 00 04" },
        { atMs: 1000, connection: 1, bytes: "10 40 00 04" },
        { atMs: 1999.9, connection: 1, bytes: "10 40 00 04 00 04" },
        { atMs: 2000, connection: 1, bytes: "10 40 00 04" }
    ];
    const asked = { packets: packets, startedAtMs: 1000, endedAtMs: 2000, share: 25, spreads: 2, nearerThan: 7 };
    const measured = measureBlock(asked);
    assert.equal(measured.ok, true);
    assert.equal(measured.outcomes.packets, 2);
    assert.equal(measured.outcomes.received, 3);
    assert.deepEqual(measured.outcomes.clock, { clockMs: 999.9000000000001, beatsMs: 2000 });

    assert.deepEqual(measureBlock(Object.assign({}, asked, { nearerThan: 0 })), { ok: false, reason: "nearer-than" });
    assert.equal(measureBlock(Object.assign({}, asked, { share: undefined })).ok, false);
    assert.deepEqual(measureBlock(Object.assign({}, asked, { packets: [{ atMs: 1500, connection: 1, bytes: "10 4g" }] })),
        { ok: false, reason: "bytes" });
});

test("bytes are read back as they are written, and nothing else is read", function () {
    assert.deepEqual(hexToBytes(""), []);
    assert.deepEqual(hexToBytes("10 42 C5 03"), [16, 66, 197, 3]);
    assert.equal(bytesToHex(hexToBytes("00 FF 0A")), "00 FF 0A");
    for (const wrong of ["10 42 c5", "1042", "10  42", " 10", "10 ", "1", "10 4G", null, undefined, 16, ["10"]]) {
        assert.equal(hexToBytes(wrong), null, JSON.stringify(wrong));
    }
});
