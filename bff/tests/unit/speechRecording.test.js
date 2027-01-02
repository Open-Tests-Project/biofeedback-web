"use strict";

// The rules of the speech recording that need no browser: what the page
// says, what it counts, which points it keeps and what the log holds.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const vision = require("@mediapipe/tasks-vision");
const context = require("frontend/pages/speech-recording/context");
const describeBrowser = require("frontend/pages/speech-recording/src/features/describeBrowser");
const describeCameraFailure = require("frontend/pages/speech-recording/src/features/describeCameraFailure");
const describeState = require("frontend/pages/speech-recording/src/features/describeState");
const describeFacts = require("frontend/pages/speech-recording/src/features/describeFacts");
const describeLive = require("frontend/pages/speech-recording/src/features/describeLive");
const describeTally = require("frontend/pages/speech-recording/src/features/describeTally");
const describeVideo = require("frontend/pages/speech-recording/src/features/describeVideo");
const videoFileName = require("frontend/pages/speech-recording/src/features/videoFileName");
const lipGap = require("frontend/pages/speech-recording/src/features/lipGap");
const newTally = require("frontend/pages/speech-recording/src/features/newTally");
const addPictureToTally = require("frontend/pages/speech-recording/src/features/addPictureToTally");
const addWindowToTally = require("frontend/pages/speech-recording/src/features/addWindowToTally");
const pickPoints = require("frontend/pages/speech-recording/src/features/pickPoints");
const pictureLine = require("frontend/pages/speech-recording/src/features/pictureLine");
const windowSamples = require("frontend/pages/speech-recording/src/features/windowSamples");
const readPhrase = require("frontend/pages/speech-recording/src/features/readPhrase");
const buildLog = require("frontend/pages/speech-recording/src/features/buildLog");

// A face of 478 points, point n at (n / 1000, n / 500, -n / 2000).
function face() {
    return Array.from({ length: 478 }, function point(unused, number) {
        return { x: number / 1000, y: number / 500, z: -number / 2000, visibility: 0 };
    });
}

function picture(at, presented) {
    return { at: at, presented: presented, captureTime: at - 40, presentationTime: at - 5, mediaTime: at / 1000, width: 1280, height: 720 };
}

test("the browser is said to be ready only when it can do all that a recording needs", function () {
    const all = { isSecureContext: true, hasMedia: true, hasPictureTimes: true, hasAudioThread: true };
    assert.deepEqual(describeBrowser(all), { state: "ok", textKey: "speech_browser_ready", values: {} });
    for (const missing of ["hasMedia", "hasPictureTimes", "hasAudioThread"]) {
        const abilities = Object.assign({}, all);
        abilities[missing] = false;
        assert.equal(describeBrowser(abilities).textKey, "speech_browser_unsupported", missing);
        assert.equal(describeBrowser(abilities).state, "error");
    }
    // An address that is not secure is said first: there the browser hides the rest.
    assert.equal(describeBrowser({ isSecureContext: false, hasMedia: false, hasPictureTimes: true, hasAudioThread: true }).textKey, "speech_browser_insecure");
});

test("why the camera did not start is told from the name of the browser's error", function () {
    assert.equal(describeCameraFailure("NotAllowedError"), "CAMERA_NOT_ALLOWED");
    assert.equal(describeCameraFailure("SecurityError"), "CAMERA_NOT_ALLOWED");
    assert.equal(describeCameraFailure("NotFoundError"), "CAMERA_NOT_FOUND");
    assert.equal(describeCameraFailure("OverconstrainedError"), "CAMERA_NOT_FOUND");
    assert.equal(describeCameraFailure("NotReadableError"), "CAMERA_IN_USE");
    assert.equal(describeCameraFailure("AbortError"), "CAMERA_IN_USE");
    assert.equal(describeCameraFailure("TypeError"), "CAMERA_NOT_STARTED");
    assert.equal(describeCameraFailure(undefined), "CAMERA_NOT_STARTED");
});

test("what can be pressed follows the state", function () {
    function said(state, more) {
        return describeState(Object.assign({ state: state, failure: null, browserReady: true, hasPhrase: true, hasLog: false }, more || {}));
    }
    function pressable(described) {
        return ["canTurnOn", "canTurnOff", "canStart", "canStop", "canType", "canSave"].filter(function can(name) {
            return described[name] === true;
        }).join(" ");
    }
    assert.equal(pressable(said("idle")), "canTurnOn canType");
    assert.equal(said("idle").textKey, "speech_state_idle");
    assert.equal(said("idle").state, "waiting");
    // While the browser asks the person, nothing is pressed.
    assert.equal(pressable(said("starting")), "canType");
    assert.equal(said("starting").textKey, "speech_state_starting");
    assert.equal(pressable(said("ready")), "canTurnOff canStart canType");
    assert.equal(said("ready").state, "ok");
    // No recording without a phrase, and the phrase is not changed while one runs.
    assert.equal(pressable(said("ready", { hasPhrase: false })), "canTurnOff canType");
    assert.equal(pressable(said("recording")), "canTurnOff canStop");
    assert.equal(said("recording").textKey, "speech_state_recording");
    assert.equal(pressable(said("lost", { hasLog: true })), "canTurnOn canType canSave");
    assert.equal(said("lost").state, "error");
    assert.equal(pressable(said("failed", { failure: "CAMERA_NOT_ALLOWED" })), "canTurnOn canType");
    // A browser that cannot record turns nothing on.
    assert.equal(pressable(said("idle", { browserReady: false })), "canType");
});

test("each failure has its own sentence, and one it does not know has the plainest", function () {
    const sentences = {
        CAMERA_NOT_ALLOWED: "speech_failed_not_allowed",
        CAMERA_NOT_FOUND: "speech_failed_not_found",
        CAMERA_IN_USE: "speech_failed_in_use",
        CAMERA_NOT_STARTED: "speech_failed_not_started",
        TRACKER_NOT_STARTED: "speech_failed_tracker",
        METER_NOT_STARTED: "speech_failed_meter",
        TRACKER_FAILED: "speech_failed_tracking",
        SOMETHING_ELSE: "speech_failed_not_started"
    };
    for (const failure of Object.keys(sentences)) {
        const said = describeState({ state: "failed", failure: failure, browserReady: true, hasPhrase: false, hasLog: true });
        assert.equal(said.textKey, sentences[failure], failure);
        assert.equal(said.state, "error");
    }
});

test("what the browser gives is said as it says it, and not known where it does not", function () {
    const unknown = { textKey: "speech_unknown", values: {} };
    assert.deepEqual(describeFacts({ facts: null, tracker: null }), { camera: unknown, microphone: unknown, processing: unknown, tracker: unknown });

    const facts = {
        video: { width: 1280, height: 720, frameRate: 29.97003 },
        audio: { sampleRate: 48000, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false, latency: 0.01 }
    };
    const said = describeFacts({ facts: facts, tracker: { loadMs: 412.6 } });
    assert.deepEqual(said.camera, { textKey: "speech_camera_value", values: { width: 1280, height: 720, rate: 30 } });
    assert.deepEqual(said.microphone, { textKey: "speech_microphone_value", values: { rate: 48000 } });
    assert.deepEqual(said.processing, { textKey: "speech_processing_off", values: {} });
    assert.deepEqual(said.tracker, { textKey: "speech_tracker_value", values: { ms: 413 } });

    // One change of the browser's that is on is said, whatever the others are.
    facts.audio.autoGainControl = true;
    facts.audio.noiseSuppression = null;
    assert.equal(describeFacts({ facts: facts, tracker: null }).processing.textKey, "speech_processing_on");
    // With none on and one not said, it is not known.
    facts.audio.autoGainControl = false;
    assert.deepEqual(describeFacts({ facts: facts, tracker: null }).processing, unknown);
    // A camera or a microphone that does not say is not known either.
    facts.video.frameRate = null;
    facts.audio.sampleRate = null;
    assert.deepEqual(describeFacts({ facts: facts, tracker: null }).camera, unknown);
    assert.deepEqual(describeFacts({ facts: facts, tracker: null }).microphone, unknown);
});

test("how far the lips are apart is the height between points 13 and 14, in percent of the picture", function () {
    const points = face();
    points[13] = { x: 0.5, y: 0.6, z: 0 };
    points[14] = { x: 0.5, y: 0.625, z: 0 };
    assert.ok(Math.abs(lipGap(points) - 2.5) < 1e-12);
    assert.equal(lipGap(null), null);
});

test("what the page shows now", function () {
    const unknown = { textKey: "speech_unknown", values: {} };
    assert.deepEqual(describeLive({ face: null, lipGap: null, rms: null }), { face: unknown, lips: unknown, level: unknown });
    const seen = describeLive({ face: true, lipGap: 2.4567, rms: 0.1 });
    assert.deepEqual(seen.face, { textKey: "speech_face_seen", values: {} });
    assert.deepEqual(seen.lips, { textKey: "speech_lips_value", values: { value: 2.5 } });
    // A tenth of the loudest is 20 decibels under it.
    assert.deepEqual(seen.level, { textKey: "speech_level_value", values: { value: -20 } });
    const unseen = describeLive({ face: false, lipGap: null, rms: 0 });
    assert.deepEqual(unseen.face, { textKey: "speech_face_not_seen", values: {} });
    assert.deepEqual(unseen.lips, unknown);
    // Silence has no logarithm.
    assert.deepEqual(unseen.level, { textKey: "speech_level_silent", values: {} });
    assert.deepEqual(describeLive({ face: true, lipGap: 0, rms: 1 }).level, { textKey: "speech_level_value", values: { value: 0 } });
});

test("a recording is counted by its pictures and its windows of sound", function () {
    const unknown = { textKey: "speech_unknown", values: {} };
    assert.deepEqual(describeTally(null), { duration: unknown, pictures: unknown, withoutFace: unknown, notGiven: unknown, track: unknown, windows: unknown });

    const tally = newTally({ startedAt: 1000 });
    assert.deepEqual(describeTally(tally).duration, { textKey: "speech_seconds_value", values: { value: 0 } });
    addPictureToTally({ tally: tally, picture: picture(1010, 31), face: true, trackMs: 8.2 });
    addPictureToTally({ tally: tally, picture: picture(1043, 32), face: false, trackMs: 12.6 });
    // Two pictures went by that the page was not given.
    addPictureToTally({ tally: tally, picture: picture(1143, 35), face: true, trackMs: 9 });
    addWindowToTally({ tally: tally, window: { receivedAt: 1020, frame: 0, rms: 0.1, peak: 0.2 } });
    addWindowToTally({ tally: tally, window: { receivedAt: 2260, frame: 480, rms: 0.1, peak: 0.2 } });
    const said = describeTally(tally);
    assert.deepEqual(said.pictures, { textKey: "speech_count_value", values: { value: 3 } });
    assert.deepEqual(said.withoutFace, { textKey: "speech_count_value", values: { value: 1 } });
    assert.deepEqual(said.notGiven, { textKey: "speech_count_value", values: { value: 2 } });
    assert.deepEqual(said.track, { textKey: "speech_ms_value", values: { value: 13 } });
    assert.deepEqual(said.windows, { textKey: "speech_count_value", values: { value: 2 } });
    // From the start to the last thing that came, to a tenth of a second.
    assert.deepEqual(said.duration, { textKey: "speech_seconds_value", values: { value: 1.3 } });

    // A browser that does not number its pictures: none is said to be missing.
    const other = newTally({ startedAt: 0 });
    addPictureToTally({ tally: other, picture: picture(10, null), face: true, trackMs: 1 });
    addPictureToTally({ tally: other, picture: picture(50, null), face: true, trackMs: 1 });
    assert.equal(other.notGiven, 0);
    // Two tallies do not share their counts.
    assert.equal(newTally({ startedAt: 0 }).pictures, 0);
});

test("the points kept are those asked for, in their order, as the tracker gave them", function () {
    const points = face();
    assert.deepEqual(pickPoints({ landmarks: points, points: [13, 0, 477] }), [
        [0.013, 0.026, -0.0065], [0, 0, -0], [0.477, 0.954, -0.2385]
    ]);
    assert.equal(pickPoints({ landmarks: null, points: [13] }), null);
    assert.throws(function () {
        pickPoints({ landmarks: points, points: [13, 478] });
    }, RangeError);
});

test("the page keeps the 40 points of the lips the tracker names, and ten of the head", function () {
    const lips = new Set();
    for (const edge of vision.FaceLandmarker.FACE_LANDMARKS_LIPS) {
        lips.add(edge.start);
        lips.add(edge.end);
    }
    assert.equal(lips.size, 40);
    assert.equal(context.points.length, 50);
    assert.equal(new Set(context.points).size, 50);
    assert.deepEqual(context.points.slice(0, 40).slice().sort(function byNumber(a, b) {
        return a - b;
    }), Array.from(lips).sort(function byNumber(a, b) {
        return a - b;
    }));
    // The two points the page shows the gap between are among them.
    assert.ok(context.points.includes(13) && context.points.includes(14));
    for (const number of context.points) {
        assert.ok(Number.isInteger(number) && number >= 0 && number < 478, String(number));
    }
    // The sound is asked for as the microphone gives it.
    assert.deepEqual(context.audioAsked, { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 });
});

test("the line of a picture holds everything the browser told of it, and the points or none", function () {
    const found = { landmarks: face(), matrix: Array.from({ length: 16 }, function number(unused, index) {
        return index;
    }) };
    const line = pictureLine({ picture: picture(2000, 61), found: found, points: [13, 14], trackMs: 7.5 });
    assert.deepEqual(line, {
        type: "picture", t: 2000, presented: 61, captureTime: 1960, presentationTime: 1995, mediaTime: 2, width: 1280, height: 720,
        trackMs: 7.5, points: [[0.013, 0.026, -0.0065], [0.014, 0.028, -0.007]], matrix: found.matrix
    });
    const none = pictureLine({ picture: picture(2033, 62), found: { landmarks: null, matrix: null }, points: [13, 14], trackMs: 3 });
    assert.equal(none.points, null);
    assert.equal(none.matrix, null);
    assert.equal(none.t, 2033);
});

test("a window of sound is a whole number of samples, or nothing is measured", function () {
    assert.equal(windowSamples({ sampleRate: 48000, windowsASecond: 100 }), 480);
    assert.equal(windowSamples({ sampleRate: 44100, windowsASecond: 100 }), 441);
    assert.throws(function () {
        windowSamples({ sampleRate: 22050, windowsASecond: 100 });
    }, RangeError);
    assert.throws(function () {
        windowSamples({ sampleRate: 0, windowsASecond: 100 });
    }, RangeError);
});

test("a phrase is kept without the spaces around it, and none or too long a one is not", function () {
    assert.deepEqual(readPhrase("  Buy Bobby a puppy \n"), { ok: true, phrase: "Buy Bobby a puppy" });
    assert.deepEqual(readPhrase(""), { ok: false, phrase: null });
    assert.deepEqual(readPhrase("   "), { ok: false, phrase: null });
    assert.equal(readPhrase("a".repeat(200)).ok, true);
    assert.equal(readPhrase("a".repeat(201)).ok, false);
});

test("the log is one JSON object a line, the first saying what the file is", function () {
    const text = buildLog({
        openedAt: "2027-01-01T10:00:00.000Z",
        userAgent: "A browser",
        appVersion: "0.1.0",
        entries: [{ type: "asked", t: 12.5 }, { type: "loudness", t: 40, frame: 480, rms: 0.1, peak: 0.2 }]
    });
    assert.ok(text.endsWith("\n"));
    const lines = text.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    assert.deepEqual(lines[0], {
        format: "open-tests/biofeedback-speech-recording-log", formatVersion: 1,
        openedAt: "2027-01-01T10:00:00.000Z", userAgent: "A browser", appVersion: "0.1.0"
    });
    assert.deepEqual(lines.slice(1), [{ type: "asked", t: 12.5 }, { type: "loudness", t: 40, frame: 480, rms: 0.1, peak: 0.2 }]);
});

test("the tracker's package is held at the version that sends nothing, and the driver names that version", function () {
    const faceTracker = require("frontend/drivers/faceTracker");
    const declared = require(path.resolve(process.cwd(), "package.json")).dependencies["@mediapipe/tasks-vision"];
    const installed = JSON.parse(fs.readFileSync(path.resolve(path.dirname(require.resolve("@mediapipe/tasks-vision")), "package.json"), "utf8"));
    assert.equal(declared, "0.10.35");
    assert.equal(installed.version, declared);
    assert.deepEqual(faceTracker.readFacts(), { package: "@mediapipe/tasks-vision", packageVersion: installed.version, delegate: "CPU" });
    //=====================
    // The package's own program names no address to send to or to fetch
    // from: later versions write there the address their figures go to.
    // ("type.googleapis.com/..." in it is the name of a kind of message,
    // not a place.) The loader beside it is the compiler's, and the only
    // addresses in it are those of the pages its comments point to.
    //======================
    const folder = path.dirname(require.resolve("@mediapipe/tasks-vision"));
    const program = fs.readFileSync(path.resolve(folder, "vision_bundle.cjs"), "utf8");
    assert.ok(!/https?:\/\//.test(program));
    for (const file of ["vision_bundle.cjs", path.join("wasm", "vision_wasm_internal.js")]) {
        const source = fs.readFileSync(path.resolve(folder, file), "utf8");
        assert.ok(!/\/v1\/log|odml\.|sendBeacon/.test(source), file);
    }
});

test("a log is not saved while a video is still being put together", function () {
    const inputs = { state: "ready", failure: null, browserReady: true, hasPhrase: true, hasLog: true };
    assert.equal(describeState(Object.assign({ finishing: false }, inputs)).canSave, true);
    assert.equal(describeState(Object.assign({ finishing: true }, inputs)).canSave, false);
    assert.equal(describeState(Object.assign({ finishing: true }, inputs, { hasLog: false })).canSave, false);
    // Everything else is as it was.
    assert.equal(describeState(Object.assign({ finishing: true }, inputs)).canStart, true);
});

test("a video's file is named after the log, the recording and the kind of file", function () {
    const inputs = { openedAt: "2027-01-01T10:20:30.456Z", number: 2 };
    assert.equal(videoFileName(Object.assign({ mimeType: "video/mp4;codecs=avc1,mp4a.40.2" }, inputs)), "speech-recording-20270101T102030Z-2.mp4");
    assert.equal(videoFileName(Object.assign({ mimeType: "video/webm;codecs=vp9,opus" }, inputs)), "speech-recording-20270101T102030Z-2.webm");
    assert.equal(videoFileName(Object.assign({ mimeType: "video/webm" }, inputs)), "speech-recording-20270101T102030Z-2.webm");
    assert.equal(videoFileName(Object.assign({ mimeType: "video/x-matroska;codecs=avc1" }, inputs)), "speech-recording-20270101T102030Z-2.mkv");
    assert.equal(videoFileName({ openedAt: "2027-01-01T10:20:30Z", number: 11, mimeType: "video/mp4" }), "speech-recording-20270101T102030Z-11.mp4");
    // The log of the same page is the same name without the number and with its own ending.
    assert.ok(videoFileName(Object.assign({ mimeType: "video/mp4" }, inputs)).startsWith("speech-recording-20270101T102030Z"));
});

test("the page says what it holds of the videos, and one can be saved when nothing is under way", function () {
    const nothing = { running: false, finishing: 0, failure: null, videos: [] };
    assert.deepEqual(describeVideo(nothing), { textKey: "speech_video_none", values: {}, canSave: false });
    const first = { number: 1, bytes: 9449999, saved: false };
    const second = { number: 2, bytes: 1050000, saved: false };
    // The earliest that is not saved, its size to a tenth of a megabyte, and how many wait.
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { videos: [first, second] })),
        { textKey: "speech_video_waiting", values: { number: 1, size: 9.4, count: 2 }, canSave: true });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { videos: [Object.assign({}, first, { saved: true }), second] })),
        { textKey: "speech_video_waiting", values: { number: 2, size: 1.1, count: 1 }, canSave: true });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { videos: [Object.assign({}, first, { saved: true }), Object.assign({}, second, { saved: true })] })),
        { textKey: "speech_video_saved", values: { count: 2 }, canSave: false });
    // While one is recorded or put together, that is said, and none is saved.
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { running: true, videos: [first] })), { textKey: "speech_video_running", values: {}, canSave: false });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { finishing: 1, videos: [first] })), { textKey: "speech_video_finishing", values: {}, canSave: false });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { running: true, finishing: 1 })).textKey, "speech_video_running");
    // One that was not kept is said with its reason, and an earlier one can still be saved.
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { failure: "VIDEO_NOT_WRITTEN_HERE" })), { textKey: "speech_video_not_here", values: {}, canSave: false });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { failure: "VIDEO_NOT_KEPT", videos: [first] })), { textKey: "speech_video_failed", values: {}, canSave: true });
    assert.deepEqual(describeVideo(Object.assign({}, nothing, { failure: "toString" })).textKey, "speech_video_failed");
});

test("the kinds of file a video is kept in are the ones the page names, the one whose sound stood nearest its picture first", function () {
    assert.deepEqual(context.videoTypes, ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4;codecs=avc1,mp4a.40.2"]);
    for (const type of context.videoTypes) {
        assert.match(videoFileName({ openedAt: "2027-01-01T10:20:30.456Z", number: 1, mimeType: type }), /\.(mp4|webm)$/);
    }
});
