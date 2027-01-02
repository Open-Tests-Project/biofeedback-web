"use strict";

// The driver and the services of the page of the marks, against a file
// and a browser that are not there: each is what the browser gives, made
// of plain objects. The real ones are tried in the scenarios.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const makeSpeechLog = require("tests/helpers/makeSpeechLog");
const context = require("frontend/pages/speech-marks/context");
const bytes = require("frontend/drivers/bytes");
const file = require("frontend/drivers/file");
const lipSignal = require("frontend/pages/speech-marks/src/features/lipSignal");
const measureMarks = require("frontend/pages/speech-marks/src/features/measureMarks");
const parseLog = require("frontend/pages/speech-marks/src/features/parseLog");
const openLog = require("frontend/pages/speech-marks/src/services/openLog");
const saveMarks = require("frontend/pages/speech-marks/src/services/saveMarks");
const player = require("frontend/drivers/player");
const openVideo = require("frontend/pages/speech-marks/src/services/openVideo");
const closeVideo = require("frontend/pages/speech-marks/src/services/closeVideo");
const playVideo = require("frontend/pages/speech-marks/src/services/playVideo");
const pauseVideo = require("frontend/pages/speech-marks/src/services/pauseVideo");
const showVideoAt = require("frontend/pages/speech-marks/src/services/showVideoAt");
const watchPause = require("frontend/pages/speech-marks/src/services/watchPause");

// What the browser gives for a file a person chose.
function chosen(name, text) {
    return {
        name: name,
        arrayBuffer: async function arrayBuffer() {
            const bytes = Buffer.from(text, "utf8");
            return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        }
    };
}

test("a chosen file is read as its name, its bytes and its text", async function () {
    const read = await file.read(chosen("a file.jsonl", "{\"città\":\"è\"}\n"));
    assert.equal(read.name, "a file.jsonl");
    assert.equal(read.text, "{\"città\":\"è\"}\n");
    assert.equal(read.bytes.byteLength, 16);
    // The bytes are the file's own: their fingerprint is that of the file on the disk.
    assert.equal(await bytes.sha256(read.bytes), crypto.createHash("sha256").update("{\"città\":\"è\"}\n", "utf8").digest("hex"));
    // Bytes that are no text of this kind are read all the same, and the file stays what it was.
    const odd = { name: "odd", arrayBuffer: async function arrayBuffer() {
        return new Uint8Array([0xff, 0x41]).buffer;
    } };
    assert.equal((await file.read(odd)).text, "\ufffdA");
    assert.equal((await file.read(odd)).bytes.byteLength, 2);
});

test("a saved recording is opened with its name and the fingerprint of its bytes", async function () {
    const text = makeSpeechLog();
    const opened = await openLog({ file: chosen("speech-recording-20270101T102030Z.jsonl", text) });
    assert.equal(opened.ok, true);
    assert.equal(opened.data.name, "speech-recording-20270101T102030Z.jsonl");
    assert.equal(opened.data.sha256, crypto.createHash("sha256").update(text, "utf8").digest("hex"));
    assert.deepEqual(opened.data.log, parseLog(text).data);
});

test("a file that is no recording, or cannot be read, is said and not thrown", async function () {
    assert.deepEqual(await openLog({ file: chosen("notes.txt", "a letter to someone") }), { ok: false, message: "not-a-log", errors: [] });
    assert.deepEqual(await openLog({ file: chosen("empty.jsonl", "") }), { ok: false, message: "not-a-log", errors: [] });
    const unreadable = { name: "gone.jsonl", arrayBuffer: async function arrayBuffer() {
        throw new Error("The file was moved");
    } };
    assert.deepEqual(await openLog({ file: unreadable }), { ok: false, message: "FILE_NOT_READ", errors: [] });
    assert.deepEqual(await openLog({ file: null }), { ok: false, message: "FILE_NOT_READ", errors: [] });
});

function inputsNamed(name, number) {
    const log = parseLog(makeSpeechLog()).data;
    const recording = Object.assign({}, log.recordings[0], { number: number });
    const lips = lipSignal({ recording: recording, signal: context.signal });
    const marks = [{ startMs: 6100, endMs: 6900, proposed: null }, { startMs: 8100, endMs: 8900, proposed: null }];
    return {
        savedAt: "2027-01-02T08:00:00.000Z", appVersion: "0.1.0", file: { name: name, sha256: "cd".repeat(32) }, openedAt: log.openedAt,
        recording: recording, signal: context.signal, cut: context.cut, index: context.index, marks: marks,
        measured: measureMarks({ samples: lips.samples, marks: marks, cut: context.cut, index: context.index })
    };
}

test("the marks are handed over as a file named after the recording's own", async function () {
    const handed = [];
    const made = [];
    const link = { hidden: false, click: function click() {
        handed.push({ name: link.download, address: link.href });
    }, remove: function remove() {} };
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, document: Object.getOwnPropertyDescriptor(globalThis, "document"), setTimeout: globalThis.setTimeout };
    URL.createObjectURL = function createObjectURL(blob) {
        made.push(blob);
        return "blob:the-marks";
    };
    URL.revokeObjectURL = function revokeObjectURL() {};
    try {
        // The driver gives the file's address back a little later; the test does not wait for it.
        globalThis.setTimeout = function setTimeout() {};
        Object.defineProperty(globalThis, "document", { configurable: true, writable: true, value: { createElement: function createElement() {
            return link;
        }, body: { appendChild: function appendChild() {} } } });
        assert.deepEqual(saveMarks(inputsNamed("speech-recording-20270101T102030Z.jsonl", 1)), { ok: true, data: { name: "speech-marks-20270101T102030Z-1.json" } });
        assert.deepEqual(saveMarks(inputsNamed("speech-recording-20270101T102030Z (1).jsonl", 3)), { ok: true, data: { name: "speech-marks-20270101T102030Z (1)-3.json" } });
        // A recording's file that was given another name keeps it.
        assert.deepEqual(saveMarks(inputsNamed("anna.first.day.jsonl", 2)), { ok: true, data: { name: "marks-anna.first.day-2.json" } });
        assert.deepEqual(saveMarks(inputsNamed("no-ending", 1)), { ok: true, data: { name: "marks-no-ending-1.json" } });
        assert.deepEqual(saveMarks(inputsNamed("my speech-recording-1.jsonl", 1)), { ok: true, data: { name: "marks-my speech-recording-1-1.json" } });
        assert.deepEqual(handed.map(function name(one) {
            return one.name;
        }), ["speech-marks-20270101T102030Z-1.json", "speech-marks-20270101T102030Z (1)-3.json", "marks-anna.first.day-2.json", "marks-no-ending-1.json", "marks-my speech-recording-1-1.json"]);
        assert.equal(handed[0].address, "blob:the-marks");
        // What is handed over is the file of the marks.
        assert.equal(made[0].type, "application/json");
        const saved = JSON.parse(await made[0].text());
        assert.equal(saved.format, "open-tests/biofeedback-speech-marks");
        assert.equal(saved.recording.file, "speech-recording-20270101T102030Z.jsonl");
        assert.equal(saved.marks.length, 2);
    } finally {
        globalThis.setTimeout = original.setTimeout;
        if (original.document === undefined) {
            delete globalThis.document;
        } else {
            Object.defineProperty(globalThis, "document", original.document);
        }
    }
    try {
        // Where nothing can be handed over, the service says so.
        assert.deepEqual(saveMarks(inputsNamed("speech-recording-20270101T102030Z.jsonl", 1)), { ok: false, message: "MARKS_NOT_SAVED", errors: [] });
    } finally {
        URL.createObjectURL = original.create;
        URL.revokeObjectURL = original.revoke;
    }
});

//=====================
// A video element, as far as the page uses it: it is given an address,
// says when it knows the video or that it cannot read it, plays, stops,
// goes to a moment, and tells of the pictures it shows.
//======================
function fakeVideo(options) {
    const listeners = {};
    const video = {
        attributes: {},
        currentTime: 0,
        duration: options.duration,
        did: [],
        addEventListener: function addEventListener(name, listener) {
            listeners[name] = (listeners[name] || []).concat([listener]);
        },
        tell: function tell(name) {
            (listeners[name] || []).forEach(function call(listener) {
                listener({});
            });
        },
        removeAttribute: function removeAttribute(name) {
            video.did.push("remove " + name);
            delete video.attributes[name];
        },
        load: function load() {
            video.did.push("load");
        },
        pause: function pause() {
            video.did.push("pause");
        },
        play: async function play() {
            video.did.push("play from " + video.currentTime);
            if (options.refusesToPlay === true) {
                throw new Error("The person pressed nothing");
            }
        },
    };
    Object.defineProperty(video, "src", {
        set: function setSrc(address) {
            video.attributes.src = address;
            video.did.push("src " + address);
            // The browser answers later, never while the address is being set.
            queueMicrotask(function answer() {
                video.tell(options.unreadable === true ? "error" : "loadedmetadata");
            });
        }
    });
    return video;
}

// The screen that is drawn again and again: each asking is kept, and the
// test says when the screen is drawn.
async function withAddresses(run) {
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, request: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame };
    const addresses = { made: [], givenBack: [], asked: [], cancelled: [] };
    globalThis.requestAnimationFrame = function requestAnimationFrame(callback) {
        addresses.asked.push(callback);
        return addresses.asked.length;
    };
    globalThis.cancelAnimationFrame = function cancelAnimationFrame(handle) {
        addresses.cancelled.push(handle);
    };
    addresses.draw = function draw() {
        addresses.asked[addresses.asked.length - 1]();
    };
    URL.createObjectURL = function createObjectURL(blob) {
        addresses.made.push(blob);
        return "blob:video-" + addresses.made.length;
    };
    URL.revokeObjectURL = function revokeObjectURL(address) {
        addresses.givenBack.push(address);
    };
    try {
        return await run(addresses);
    } finally {
        URL.createObjectURL = original.create;
        URL.revokeObjectURL = original.revoke;
        globalThis.requestAnimationFrame = original.request;
        globalThis.cancelAnimationFrame = original.cancel;
    }
}

test("a video's time is told whenever it has changed, once for every drawing of the screen", async function () {
    await withAddresses(async function (screen) {
        const video = fakeVideo({ duration: 9.03 });
        const told = [];
        const watching = player.watchTime({ video: video, onTime: function onTime(time) {
            told.push(time);
        } });
        assert.equal(screen.asked.length, 1);
        screen.draw();
        // The first look tells where the video is; a time that stands still is not told again.
        assert.deepEqual(told, [{ seconds: 0 }]);
        screen.draw();
        screen.draw();
        assert.deepEqual(told, [{ seconds: 0 }]);
        video.currentTime = 1.25;
        screen.draw();
        video.currentTime = 1.266;
        screen.draw();
        assert.deepEqual(told, [{ seconds: 0 }, { seconds: 1.25 }, { seconds: 1.266 }]);
        // The next look is asked for after every one.
        assert.equal(screen.asked.length, 6);

        player.stopWatchingTime(watching);
        assert.deepEqual(screen.cancelled, [6]);
        // A look that was already on its way tells nothing and asks for no other; stopping twice does nothing.
        video.currentTime = 2;
        screen.draw();
        player.stopWatchingTime(watching);
        assert.deepEqual(told.length, 3);
        assert.equal(screen.asked.length, 6);
        assert.deepEqual(screen.cancelled, [6]);

        // Who is told may stop the telling from inside it.
        const inside = player.watchTime({ video: video, onTime: function onTime() {
            player.stopWatchingTime(inside);
        } });
        screen.draw();
        assert.equal(screen.asked.length, 7);
    });
});

test("a chosen file is also read as its bytes alone", async function () {
    const read = await file.readBytes(chosen("a video.webm", "not really a video"));
    assert.deepEqual(Object.keys(read), ["name", "bytes"]);
    assert.equal(read.name, "a video.webm");
    assert.equal(await bytes.sha256(read.bytes), crypto.createHash("sha256").update("not really a video").digest("hex"));
});

test("a video file is put into the page's video element, played, stopped, shown at a moment and taken out", async function () {
    await withAddresses(async function (addresses) {
        const video = fakeVideo({ duration: 9.03 });
        const theFile = chosen("a video.webm", "not really a video");
        const loaded = await player.load({ video: video, file: theFile });
        assert.deepEqual(loaded, { address: "blob:video-1", duration: 9.03 });
        assert.equal(addresses.made[0], theFile);
        assert.deepEqual(video.did, ["src blob:video-1"]);

        await player.playFrom({ video: video, seconds: 1.098 });
        player.pause(video);
        player.showAt({ video: video, seconds: 2.5 });
        assert.deepEqual(video.did.slice(1), ["play from 1.098", "pause", "pause"]);
        assert.equal(video.currentTime, 2.5);

        const paused = [];
        player.onPaused({ video: video, onPaused: function onPaused() {
            paused.push("paused");
        } });
        video.tell("pause");
        assert.deepEqual(paused, ["paused"]);

        player.unload({ video: video, address: loaded.address });
        assert.deepEqual(video.did.slice(4), ["pause", "remove src", "load"]);
        assert.deepEqual(addresses.givenBack, ["blob:video-1"]);
    });
});

test("a file the browser cannot read as a video is taken out again, and its address given back", async function () {
    await withAddresses(async function (addresses) {
        const video = fakeVideo({ duration: NaN, unreadable: true });
        await assert.rejects(player.load({ video: video, file: chosen("notes.txt", "a letter") }), /not a video/);
        assert.deepEqual(video.did, ["src blob:video-1", "remove src", "load"]);
        assert.deepEqual(addresses.givenBack, ["blob:video-1"]);
    });
});

test("the video of a recording is opened only when its bytes are the ones the log names", async function () {
    await withAddresses(async function (addresses) {
        const mark = crypto.createHash("sha256").update("the video").digest("hex");
        const times = [];
        function onTime(told) {
            times.push(told.seconds);
        }
        const video = fakeVideo({ duration: 9.03 });
        const opened = await openVideo({ file: chosen("speech-recording-20270101T102030Z-1.webm", "the video"), video: video, sha256: mark, onTime: onTime });
        assert.equal(opened.ok, true);
        assert.deepEqual([opened.data.name, opened.data.address, opened.data.duration], ["speech-recording-20270101T102030Z-1.webm", "blob:video-1", 9.03]);
        // The video's time is told as it changes.
        video.currentTime = 1.5;
        addresses.draw();
        video.currentTime = 1.54;
        addresses.draw();
        assert.deepEqual(times, [1.5, 1.54]);

        // Another file: refused before the element is touched.
        const other = fakeVideo({ duration: 9.03 });
        assert.deepEqual(await openVideo({ file: chosen("another.webm", "another video"), video: other, sha256: mark, onTime: onTime }), { ok: false, message: "VIDEO_OF_ANOTHER", errors: [] });
        assert.deepEqual(other.did, []);
        // A log that does not name the file takes what the person says.
        const unnamed = await openVideo({ file: chosen("another.webm", "another video"), video: other, sha256: null, onTime: onTime });
        assert.equal(unnamed.ok, true);
        assert.equal(unnamed.data.name, "another.webm");
        // The right bytes that are no video, and a file that cannot be read.
        assert.deepEqual(await openVideo({ file: chosen("a.webm", "the video"), video: fakeVideo({ duration: NaN, unreadable: true }), sha256: mark, onTime: onTime }), { ok: false, message: "VIDEO_NOT_READ", errors: [] });
        const gone = { name: "gone.webm", arrayBuffer: async function arrayBuffer() {
            throw new Error("The file was moved");
        } };
        assert.deepEqual(await openVideo({ file: gone, video: fakeVideo({ duration: 1 }), sha256: null, onTime: onTime }), { ok: false, message: "VIDEO_NOT_READ", errors: [] });

        // Closing stops the telling and takes the file out.
        assert.deepEqual(closeVideo({ video: video, address: opened.data.address, watching: opened.data.watching }), { ok: true, data: {} });
        assert.deepEqual(video.did.slice(1), ["pause", "remove src", "load"]);
        assert.deepEqual(addresses.cancelled, [3]);
        assert.ok(addresses.givenBack.includes("blob:video-1"));
        assert.deepEqual(closeVideo({ video: null, address: "blob:video-1", watching: opened.data.watching }), { ok: false, message: "VIDEO_NOT_CLOSED", errors: [] });
    });
});

test("the video is played, stopped and shown at a moment through services that do not throw", async function () {
    const video = fakeVideo({ duration: 9.03 });
    assert.deepEqual(await playVideo({ video: video, seconds: 1.098 }), { ok: true, data: {} });
    assert.deepEqual(pauseVideo({ video: video }), { ok: true, data: {} });
    assert.deepEqual(showVideoAt({ video: video, seconds: 3.25 }), { ok: true, data: {} });
    assert.deepEqual(video.did, ["play from 1.098", "pause", "pause"]);
    assert.equal(video.currentTime, 3.25);
    const paused = [];
    assert.deepEqual(watchPause({ video: video, onPaused: function onPaused() {
        paused.push("paused");
    } }), { ok: true, data: {} });
    video.tell("pause");
    assert.deepEqual(paused, ["paused"]);

    // A browser that does not let the page play, and an element that is not there.
    assert.deepEqual(await playVideo({ video: fakeVideo({ duration: 9.03, refusesToPlay: true }), seconds: 0 }), { ok: false, message: "VIDEO_NOT_PLAYED", errors: [] });
    assert.deepEqual(await playVideo({ video: null, seconds: 0 }), { ok: false, message: "VIDEO_NOT_PLAYED", errors: [] });
    assert.deepEqual(pauseVideo({ video: null }), { ok: false, message: "VIDEO_NOT_PAUSED", errors: [] });
    assert.deepEqual(showVideoAt({ video: null, seconds: 0 }), { ok: false, message: "VIDEO_NOT_SHOWN", errors: [] });
    assert.deepEqual(watchPause({ video: null, onPaused: function onPaused() {} }), { ok: false, message: "PAUSE_NOT_WATCHED", errors: [] });
});
