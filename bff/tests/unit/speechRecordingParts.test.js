"use strict";

// The drivers and the services of the speech recording, against a camera,
// a microphone, a browser's sound and a face tracker that are not there:
// each is what the browser or the tracker's package gives, made of plain
// objects. The real ones are tried in the scenarios and by a person.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");
const vm = require("node:vm");

const vision = require("@mediapipe/tasks-vision");
const browser = require("frontend/drivers/browser");
const media = require("frontend/drivers/media");
const video = require("frontend/drivers/video");
const loudness = require("frontend/drivers/loudness");
const bytes = require("frontend/drivers/bytes");
const faceTracker = require("frontend/drivers/faceTracker");
const checkBrowser = require("frontend/pages/speech-recording/src/services/checkBrowser");
const openCamera = require("frontend/pages/speech-recording/src/services/openCamera");
const openTracker = require("frontend/pages/speech-recording/src/services/openTracker");
const openMeter = require("frontend/pages/speech-recording/src/services/openMeter");
const watchPictures = require("frontend/pages/speech-recording/src/services/watchPictures");
const trackPicture = require("frontend/pages/speech-recording/src/services/trackPicture");
const readClock = require("frontend/pages/speech-recording/src/services/readClock");
const turnOff = require("frontend/pages/speech-recording/src/services/turnOff");
const saveLog = require("frontend/pages/speech-recording/src/services/saveLog");
const recorder = require("frontend/drivers/recorder");
const startVideo = require("frontend/pages/speech-recording/src/services/startVideo");
const endVideo = require("frontend/pages/speech-recording/src/services/endVideo");
const saveVideo = require("frontend/pages/speech-recording/src/services/saveVideo");

function failure(name) {
    const error = new Error(name);
    error.name = name;
    return error;
}

// Puts values among the globals for the time of one test.
async function withGlobals(values, run) {
    const before = {};
    for (const name of Object.keys(values)) {
        before[name] = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true });
    }
    try {
        return await run();
    } finally {
        for (const name of Object.keys(values)) {
            if (before[name] === undefined) {
                delete globalThis[name];
            } else {
                Object.defineProperty(globalThis, name, before[name]);
            }
        }
    }
}

// Puts a member in the browser's navigator for the time of one test.
async function withNavigator(name, value, run) {
    const before = Object.getOwnPropertyDescriptor(globalThis.navigator, name);
    Object.defineProperty(globalThis.navigator, name, { value: value, configurable: true });
    try {
        return await run();
    } finally {
        if (before === undefined) {
            delete globalThis.navigator[name];
        } else {
            Object.defineProperty(globalThis.navigator, name, before);
        }
    }
}

// A track of a camera or a microphone.
function track(kind, settings) {
    const listeners = [];
    return {
        kind: kind,
        stopped: 0,
        getSettings: function getSettings() {
            return settings;
        },
        stop: function stop() {
            this.stopped += 1;
        },
        addEventListener: function addEventListener(type, listener) {
            assert.equal(type, "ended");
            listeners.push(listener);
        },
        end: function end() {
            listeners.forEach(function call(listener) {
                listener();
            });
        }
    };
}

function stream(videoSettings, audioSettings) {
    const tracks = [
        track("video", videoSettings || { width: 1280, height: 720, frameRate: 30, deviceId: "a camera" }),
        track("audio", audioSettings || { sampleRate: 48000, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false, latency: 0.01, deviceId: "a microphone" })
    ];
    return {
        tracks: tracks,
        getTracks: function getTracks() {
            return tracks;
        },
        getVideoTracks: function getVideoTracks() {
            return [tracks[0]];
        },
        getAudioTracks: function getAudioTracks() {
            return [tracks[1]];
        }
    };
}

// A video element that shows a picture when the test says so.
function element(options) {
    const shown = {
        srcObject: null,
        played: 0,
        paused: 0,
        asked: 0,
        cancelled: [],
        waiting: null,
        play: async function play() {
            if (options && options.play === false) {
                throw failure("NotAllowedError");
            }
            shown.played += 1;
        },
        pause: function pause() {
            shown.paused += 1;
        },
        requestVideoFrameCallback: function requestVideoFrameCallback(callback) {
            shown.asked += 1;
            shown.waiting = callback;
            return shown.asked;
        },
        cancelVideoFrameCallback: function cancelVideoFrameCallback(handle) {
            shown.cancelled.push(handle);
            shown.waiting = null;
        },
        present: function present(now, metadata) {
            const callback = shown.waiting;
            shown.waiting = null;
            callback(now, metadata);
        }
    };
    return shown;
}

// The browser's sound, as far as the driver uses it.
function sound(options) {
    const made = { contexts: [], nodes: [] };
    made.AudioContext = function AudioContext() {
        const context = {
            sampleRate: options && options.sampleRate ? options.sampleRate : 48000,
            state: "suspended",
            currentTime: 1.5,
            baseLatency: 0.005,
            outputLatency: 0.02,
            modules: [],
            sources: [],
            closed: 0,
            audioWorklet: {
                addModule: async function addModule(address) {
                    if (options && options.module === false) {
                        throw failure("AbortError");
                    }
                    context.modules.push(address);
                }
            },
            createMediaStreamSource: function createMediaStreamSource(from) {
                const source = { from: from, to: null, disconnected: 0 };
                source.connect = function connect(node) {
                    source.to = node;
                };
                source.disconnect = function disconnect() {
                    source.disconnected += 1;
                };
                context.sources.push(source);
                return source;
            },
            resume: async function resume() {
                context.state = "running";
            },
            getOutputTimestamp: function getOutputTimestamp() {
                return { contextTime: 1.47, performanceTime: 2210.5 };
            },
            close: async function close() {
                context.closed += 1;
                context.state = "closed";
            }
        };
        made.contexts.push(context);
        return context;
    };
    made.AudioWorkletNode = function AudioWorkletNode(context, name, settings) {
        if (options && options.node === false) {
            throw failure("InvalidStateError");
        }
        const node = { context: context, name: name, settings: settings, port: { onmessage: null }, disconnected: 0 };
        node.disconnect = function disconnect() {
            node.disconnected += 1;
        };
        made.nodes.push(node);
        return node;
    };
    return made;
}

test("the browser says whether it can record here", async function () {
    const can = { getUserMedia: function getUserMedia() {} };
    function Video() {}
    Video.prototype.requestVideoFrameCallback = function requestVideoFrameCallback() {};
    const made = sound();
    await withNavigator("mediaDevices", can, async function () {
        await withGlobals({ window: { isSecureContext: true }, HTMLVideoElement: Video, AudioContext: made.AudioContext, AudioWorkletNode: made.AudioWorkletNode }, async function () {
            assert.deepEqual(browser.readRecordingAbilities(), { isSecureContext: true, hasMedia: true, hasPictureTimes: true, hasAudioThread: true });
            assert.deepEqual(await checkBrowser(), { ok: true, data: { isSecureContext: true, hasMedia: true, hasPictureTimes: true, hasAudioThread: true } });
        });
        // A browser whose video does not say when a picture is shown, and that has no audio thread.
        await withGlobals({ window: { isSecureContext: false }, HTMLVideoElement: function Plain() {} }, async function () {
            assert.deepEqual(browser.readRecordingAbilities(), { isSecureContext: false, hasMedia: true, hasPictureTimes: false, hasAudioThread: false });
        });
    });
    await withGlobals({ window: { isSecureContext: true } }, async function () {
        assert.equal(browser.readRecordingAbilities().hasMedia, false);
    });
    // Where the browser cannot even be asked, the service says so and does not throw.
    assert.deepEqual(await checkBrowser(), { ok: false, message: "BROWSER_NOT_READ", errors: [] });
});

test("the camera and the microphone are asked for together, as the caller describes them", async function () {
    const asked = [];
    const given = stream();
    await withNavigator("mediaDevices", {
        getUserMedia: async function getUserMedia(constraints) {
            asked.push(constraints);
            return given;
        }
    }, async function () {
        const opened = await media.open({ video: { width: { ideal: 1280 } }, audio: { echoCancellation: false } });
        assert.equal(opened, given);
        assert.deepEqual(asked, [{ video: { width: { ideal: 1280 } }, audio: { echoCancellation: false } }]);
    });
});

test("what the browser gives is read without the names of the devices", function () {
    assert.deepEqual(media.readFacts(stream()), {
        video: { width: 1280, height: 720, frameRate: 30 },
        audio: { sampleRate: 48000, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false, latency: 0.01 }
    });
    // What a browser does not say is null, and so is what it says in another way.
    assert.deepEqual(media.readFacts(stream({ width: 640, label: "Someone's camera" }, { echoCancellation: "system" })), {
        video: { width: 640, height: null, frameRate: null },
        audio: { sampleRate: null, channelCount: null, echoCancellation: null, noiseSuppression: null, autoGainControl: null, latency: null }
    });
});

test("a camera or a microphone that stops by itself is told once, and giving them back stops both", function () {
    const given = stream();
    const lost = [];
    const before = performance.now();
    media.onLost({ stream: given, onLost: function onLost(event) {
        lost.push(event);
    } });
    assert.deepEqual(lost, []);
    given.tracks[1].end();
    given.tracks[0].end();
    assert.equal(lost.length, 1);
    assert.ok(lost[0].at >= before && lost[0].at <= performance.now());
    media.close(given);
    assert.deepEqual(given.tracks.map(function stops(one) {
        return one.stopped;
    }), [1, 1]);
});

test("the camera is shown in a video element and taken out of it", async function () {
    const shown = element();
    const given = stream();
    await video.show({ video: shown, stream: given });
    assert.equal(shown.srcObject, given);
    assert.equal(shown.played, 1);
    video.hide(shown);
    assert.equal(shown.srcObject, null);
    assert.equal(shown.paused, 1);
});

test("every picture is told with what the browser knows of it, and the next is asked for after it", function () {
    const shown = element();
    const told = [];
    const watching = video.watch({ video: shown, onPicture: function onPicture(picture) {
        // While a picture is worked on, no other is asked for.
        assert.equal(shown.waiting, null);
        told.push(picture);
    } });
    assert.equal(shown.asked, 1);
    shown.present(1000.5, { presentedFrames: 31, captureTime: 960.25, presentationTime: 995, mediaTime: 1.001, width: 1280, height: 720, expectedDisplayTime: 1010 });
    // A browser that does not know when the camera took the picture.
    shown.present(1033.5, { presentedFrames: 32, presentationTime: 1028, mediaTime: 1.034, width: 1280, height: 720 });
    assert.deepEqual(told, [
        { at: 1000.5, presented: 31, captureTime: 960.25, presentationTime: 995, mediaTime: 1.001, width: 1280, height: 720 },
        { at: 1033.5, presented: 32, captureTime: null, presentationTime: 1028, mediaTime: 1.034, width: 1280, height: 720 }
    ]);
    assert.equal(shown.asked, 3);

    video.stopWatching(watching);
    assert.deepEqual(shown.cancelled, [3]);
    assert.equal(shown.waiting, null);
    // Stopping twice asks the browser nothing more.
    video.stopWatching(watching);
    assert.deepEqual(shown.cancelled, [3]);
});

test("a picture whose time is not later than the one before is passed over, and the next is still asked for", function () {
    const shown = element();
    const told = [];
    const watching = video.watch({ video: shown, onPicture: function onPicture(picture) {
        told.push(picture.presented);
    } });
    shown.present(1000, { presentedFrames: 1 });
    // The same moment for another picture, then a moment before it.
    shown.present(1000, { presentedFrames: 2 });
    shown.present(999.5, { presentedFrames: 3 });
    assert.equal(shown.asked, 4);
    shown.present(1000.001, { presentedFrames: 4 });
    assert.deepEqual(told, [1, 4]);
    // A first picture at the very start of the page's clock is told.
    const early = element();
    const first = [];
    video.watch({ video: early, onPicture: function onPicture(picture) {
        first.push(picture.at);
    } });
    early.present(0, { presentedFrames: 1 });
    assert.deepEqual(first, [0]);
    video.stopWatching(watching);
});

test("a picture that arrives as the watching is stopped is not told, and no other is asked for", function () {
    const shown = element();
    const told = [];
    const watching = video.watch({ video: shown, onPicture: function onPicture(picture) {
        told.push(picture);
        video.stopWatching(watching);
    } });
    const late = shown.waiting;
    shown.present(10, { presentedFrames: 1 });
    assert.equal(told.length, 1);
    // Stopped inside the telling: the next picture is not asked for.
    assert.equal(shown.asked, 1);
    // A picture the browser had already on its way.
    late(20, { presentedFrames: 2 });
    assert.equal(told.length, 1);
});

test("the program of the audio thread measures windows that follow one another", function () {
    const source = fs.readFileSync(path.resolve(process.cwd(), "frontend", "drivers", "loudness.worklet.js"), "utf8");
    const registered = {};
    const posted = [];
    const scope = {
        currentFrame: 0,
        Math: Math,
        AudioWorkletProcessor: function AudioWorkletProcessor() {
            this.port = { postMessage: function postMessage(message) {
                posted.push(message);
            } };
        },
        registerProcessor: function registerProcessor(name, processor) {
            registered[name] = processor;
        }
    };
    vm.runInNewContext(source, scope);
    assert.deepEqual(Object.keys(registered), ["loudness-meter"]);
    const meter = new registered["loudness-meter"]({ processorOptions: { windowSamples: 4 } });

    function block(samples) {
        assert.equal(meter.process([[Float32Array.from(samples)]]), true);
        scope.currentFrame += samples.length;
    }
    // Blocks of three samples, windows of four: a window goes across blocks.
    block([0.5, -0.5, 0.5]);
    assert.equal(posted.length, 0);
    block([-0.5, 1, 0]);
    block([0, 0, 0.25]);
    assert.deepEqual(JSON.parse(JSON.stringify(posted)), [{ frame: 0, rms: 0.5, peak: 0.5 }, { frame: 4, rms: 0.5, peak: 1 }]);

    // A block with no sound in it drops the window that was being filled.
    assert.equal(meter.process([[]]), true);
    scope.currentFrame += 3;
    block([1, 1, 1]);
    block([1, 0, 0]);
    assert.deepEqual(JSON.parse(JSON.stringify(posted[2])), { frame: 12, rms: 1, peak: 1 });
    assert.equal(posted.length, 3);
});

test("the sound is started with the program of the audio thread, measured in windows and stopped", async function () {
    const made = sound();
    await withGlobals({ AudioContext: made.AudioContext, AudioWorkletNode: made.AudioWorkletNode }, async function () {
        const meter = await loudness.open({ workletAddress: "/public/loudness.worklet_abc.js" });
        assert.equal(meter.sampleRate, 48000);
        assert.deepEqual(meter.context.modules, ["/public/loudness.worklet_abc.js"]);

        const given = stream();
        const heard = [];
        const before = performance.now();
        await loudness.listen({ meter: meter, stream: given, windowSamples: 480, onWindow: function onWindow(window) {
            heard.push(window);
        } });
        const node = made.nodes[0];
        assert.equal(node.name, "loudness-meter");
        // One channel in, nothing out: the sound is measured and not played.
        assert.deepEqual(node.settings, { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit", processorOptions: { windowSamples: 480 } });
        assert.equal(meter.context.sources[0].from, given);
        assert.equal(meter.context.sources[0].to, node);
        assert.equal(meter.context.state, "running");

        node.port.onmessage({ data: { frame: 960, rms: 0.25, peak: 0.5 } });
        assert.equal(heard.length, 1);
        assert.ok(heard[0].receivedAt >= before && heard[0].receivedAt <= performance.now());
        assert.deepEqual([heard[0].frame, heard[0].rms, heard[0].peak], [960, 0.25, 0.5]);

        const clock = loudness.readClock(meter);
        assert.ok(clock.at >= before && clock.at <= performance.now());
        assert.deepEqual([clock.contextTime, clock.performanceTime, clock.currentTime, clock.baseLatency, clock.outputLatency], [1.47, 2210.5, 1.5, 0.005, 0.02]);
        // A browser that does not guess its latencies.
        delete meter.context.baseLatency;
        delete meter.context.outputLatency;
        assert.deepEqual([loudness.readClock(meter).baseLatency, loudness.readClock(meter).outputLatency], [null, null]);
        assert.deepEqual(readClock({ meter: meter }).data.contextTime, 1.47);
        assert.deepEqual(readClock({ meter: null }), { ok: false, message: "CLOCK_NOT_READ", errors: [] });

        await loudness.close(meter);
        assert.equal(node.port.onmessage, null);
        assert.equal(node.disconnected, 1);
        assert.equal(meter.context.sources[0].disconnected, 1);
        assert.equal(meter.context.closed, 1);
        // Stopping twice closes nothing twice.
        await loudness.close(meter);
        assert.equal(meter.context.closed, 1);
    });
});

test("a sound whose program does not load is closed again", async function () {
    const made = sound({ module: false });
    await withGlobals({ AudioContext: made.AudioContext, AudioWorkletNode: made.AudioWorkletNode }, async function () {
        await assert.rejects(loudness.open({ workletAddress: "/public/none.js" }), { name: "AbortError" });
        assert.equal(made.contexts[0].closed, 1);
        const result = await openMeter({ stream: stream(), workletAddress: "/public/none.js", windowsASecond: 100, onWindow: function onWindow() {} });
        assert.deepEqual(result, { ok: false, message: "METER_NOT_STARTED", errors: [] });
    });
});

test("the measure of the sound is started in windows of a hundredth of a second, or not at all", async function () {
    const made = sound();
    await withGlobals({ AudioContext: made.AudioContext, AudioWorkletNode: made.AudioWorkletNode }, async function () {
        const result = await openMeter({ stream: stream(), workletAddress: "/public/w.js", windowsASecond: 100, onWindow: function onWindow() {} });
        assert.equal(result.ok, true);
        assert.deepEqual(result.data.facts, { sampleRate: 48000, windowSamples: 480 });
        assert.equal(made.nodes[0].settings.processorOptions.windowSamples, 480);
    });
    // A rate the windows do not divide: the sound that was started is closed again.
    const odd = sound({ sampleRate: 22050 });
    await withGlobals({ AudioContext: odd.AudioContext, AudioWorkletNode: odd.AudioWorkletNode }, async function () {
        const result = await openMeter({ stream: stream(), workletAddress: "/public/w.js", windowsASecond: 100, onWindow: function onWindow() {} });
        assert.deepEqual(result, { ok: false, message: "METER_NOT_STARTED", errors: [] });
        assert.equal(odd.contexts[0].closed, 1);
        assert.equal(odd.nodes.length, 0);
    });
    // A browser that will not make the node.
    const broken = sound({ node: false });
    await withGlobals({ AudioContext: broken.AudioContext, AudioWorkletNode: broken.AudioWorkletNode }, async function () {
        const result = await openMeter({ stream: stream(), workletAddress: "/public/w.js", windowsASecond: 100, onWindow: function onWindow() {} });
        assert.equal(result.ok, false);
        assert.equal(broken.contexts[0].closed, 1);
    });
});

test("a file of the server is read as bytes and marked", async function () {
    const original = globalThis.fetch;
    try {
        const asked = [];
        globalThis.fetch = async function fetch(address) {
            asked.push(address);
            return { ok: true, status: 200, arrayBuffer: async function arrayBuffer() {
                return Uint8Array.from([97, 98, 99]).buffer;
            } };
        };
        const read = await bytes.read("/public/model_abc.task");
        assert.deepEqual(asked, ["/public/model_abc.task"]);
        assert.deepEqual(Array.from(read), [97, 98, 99]);
        // The SHA-256 of "abc".
        assert.equal(await bytes.sha256(read), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

        globalThis.fetch = async function fetch() {
            return { ok: false, status: 404 };
        };
        await assert.rejects(bytes.read("/public/none.task"), /404/);
    } finally {
        globalThis.fetch = original;
    }
});

// The tracker's package with a tracker that is not there.
async function withTracker(options, run) {
    const original = vision.FaceLandmarker.createFromOptions;
    const made = { asked: [], tracked: [], closed: 0 };
    vision.FaceLandmarker.createFromOptions = async function createFromOptions(files, settings) {
        if (options.start === false) {
            throw new Error("The tracker's program was not given");
        }
        made.asked.push({ files: files, settings: settings });
        return {
            detectForVideo: function detectForVideo(element, atMs) {
                if (options.track === false) {
                    throw new Error("The tracker stopped");
                }
                made.tracked.push([element, atMs]);
                return options.found;
            },
            close: function close() {
                if (options.close === false) {
                    throw new Error("The tracker will not end");
                }
                made.closed += 1;
            }
        };
    };
    try {
        return await run(made);
    } finally {
        vision.FaceLandmarker.createFromOptions = original;
    }
}

test("the tracker is started on the processor, for a video, with one face and what the caller names", async function () {
    const found = {
        faceLandmarks: [[{ x: 0.1, y: 0.2, z: 0.3 }]],
        faceBlendshapes: [],
        facialTransformationMatrixes: [{ rows: 4, columns: 4, data: Float32Array.from({ length: 16 }, function number(unused, index) {
            return index;
        }) }]
    };
    await withTracker({ found: found }, async function (made) {
        const model = Uint8Array.from([1, 2, 3]);
        const tracker = await faceTracker.open({
            loaderAddress: "/public/loader.js", binaryAddress: "/public/program.wasm", model: model,
            minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.6, minTrackingConfidence: 0.7
        });
        assert.deepEqual(made.asked, [{
            files: { wasmLoaderPath: "/public/loader.js", wasmBinaryPath: "/public/program.wasm" },
            settings: {
                baseOptions: { modelAssetBuffer: model, delegate: "CPU" },
                runningMode: "VIDEO",
                numFaces: 1,
                minFaceDetectionConfidence: 0.5,
                minFacePresenceConfidence: 0.6,
                minTrackingConfidence: 0.7,
                outputFaceBlendshapes: false,
                outputFacialTransformationMatrixes: true
            }
        }]);
        const shown = element();
        const tracked = faceTracker.track({ tracker: tracker, video: shown, atMs: 1234.5 });
        assert.deepEqual(made.tracked, [[shown, 1234.5]]);
        assert.equal(tracked.landmarks, found.faceLandmarks[0]);
        // The matrix is passed on as plain numbers.
        assert.ok(Array.isArray(tracked.matrix));
        assert.deepEqual(tracked.matrix, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
        faceTracker.close(tracker);
        assert.equal(made.closed, 1);
    });
});

test("a picture with no face gives no points and no matrix", async function () {
    await withTracker({ found: { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] } }, async function () {
        const tracker = await faceTracker.open({ loaderAddress: "a", binaryAddress: "b", model: new Uint8Array(1), minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
        assert.deepEqual(faceTracker.track({ tracker: tracker, video: element(), atMs: 1 }), { landmarks: null, matrix: null });
        assert.deepEqual(trackPicture({ tracker: tracker, element: element(), atMs: 2 }), { ok: true, data: { landmarks: null, matrix: null } });
    });
    await withTracker({ track: false }, async function () {
        const tracker = await faceTracker.open({ loaderAddress: "a", binaryAddress: "b", model: new Uint8Array(1), minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
        assert.deepEqual(trackPicture({ tracker: tracker, element: element(), atMs: 3 }), { ok: false, message: "TRACKER_FAILED", errors: [] });
    });
});

test("the tracker is handed the model as the bytes whose mark goes into the log", async function () {
    const original = globalThis.fetch;
    try {
        globalThis.fetch = async function fetch(address) {
            if (address !== "/public/model_abc.task") {
                return { ok: false, status: 404 };
            }
            return { ok: true, status: 200, arrayBuffer: async function arrayBuffer() {
                return Uint8Array.from([97, 98, 99]).buffer;
            } };
        };
        const inputs = {
            loaderAddress: "/public/loader.js", binaryAddress: "/public/program.wasm", modelAddress: "/public/model_abc.task",
            minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5
        };
        await withTracker({ found: null }, async function (made) {
            const result = await openTracker(inputs);
            assert.equal(result.ok, true);
            assert.deepEqual(result.data.facts, {
                package: "@mediapipe/tasks-vision", packageVersion: "0.10.35", delegate: "CPU",
                modelSHA256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
            });
            assert.deepEqual(Array.from(made.asked[0].settings.baseOptions.modelAssetBuffer), [97, 98, 99]);
            assert.equal(made.asked[0].files.wasmLoaderPath, "/public/loader.js");
        });
        // A model the server does not give, and a tracker that does not start.
        await withTracker({ found: null }, async function () {
            assert.deepEqual(await openTracker(Object.assign({}, inputs, { modelAddress: "/public/none.task" })), { ok: false, message: "TRACKER_NOT_STARTED", errors: [] });
        });
        await withTracker({ start: false }, async function () {
            assert.deepEqual(await openTracker(inputs), { ok: false, message: "TRACKER_NOT_STARTED", errors: [] });
        });
    } finally {
        globalThis.fetch = original;
    }
});

test("the camera is turned on, shown and read; one that cannot be shown is given back", async function () {
    const given = stream();
    const lost = [];
    await withNavigator("mediaDevices", {
        getUserMedia: async function getUserMedia() {
            return given;
        }
    }, async function () {
        const shown = element();
        const result = await openCamera({ video: {}, audio: {}, element: shown, onLost: function onLost(event) {
            lost.push(event);
        } });
        assert.equal(result.ok, true);
        assert.equal(result.data.stream, given);
        assert.equal(result.data.facts.video.width, 1280);
        assert.equal(shown.srcObject, given);
        given.tracks[0].end();
        assert.equal(lost.length, 1);

        const other = await openCamera({ video: {}, audio: {}, element: element({ play: false }), onLost: function onLost() {} });
        assert.deepEqual(other, { ok: false, message: "CAMERA_NOT_ALLOWED", errors: [] });
        assert.deepEqual(given.tracks.map(function stops(one) {
            return one.stopped;
        }), [1, 1]);
    });
});

test("a camera the browser does not give says why", async function () {
    for (const [name, code] of [["NotAllowedError", "CAMERA_NOT_ALLOWED"], ["NotFoundError", "CAMERA_NOT_FOUND"], ["NotReadableError", "CAMERA_IN_USE"], ["Whatever", "CAMERA_NOT_STARTED"]]) {
        await withNavigator("mediaDevices", {
            getUserMedia: async function getUserMedia() {
                throw failure(name);
            }
        }, async function () {
            assert.deepEqual(await openCamera({ video: {}, audio: {}, element: element(), onLost: function onLost() {} }), { ok: false, message: code, errors: [] });
        });
    }
    // A browser that has no camera to ask for at all, and one that throws something that is no error.
    assert.deepEqual(await openCamera({ video: {}, audio: {}, element: element(), onLost: function onLost() {} }), { ok: false, message: "CAMERA_NOT_STARTED", errors: [] });
    await withNavigator("mediaDevices", {
        getUserMedia: async function getUserMedia() {
            throw null;
        }
    }, async function () {
        assert.deepEqual(await openCamera({ video: {}, audio: {}, element: element(), onLost: function onLost() {} }), { ok: false, message: "CAMERA_NOT_STARTED", errors: [] });
    });
});

test("the pictures are watched through a service that does not throw", function () {
    const shown = element();
    const told = [];
    const result = watchPictures({ element: shown, onPicture: function onPicture(picture) {
        told.push(picture);
    } });
    assert.equal(result.ok, true);
    shown.present(5, { presentedFrames: 1 });
    assert.equal(told.length, 1);
    assert.deepEqual(watchPictures({ element: {}, onPicture: function onPicture() {} }), { ok: false, message: "CAMERA_NOT_STARTED", errors: [] });
});

test("everything that is on is turned off, whatever happens to one part", async function () {
    const made = sound();
    await withGlobals({ AudioContext: made.AudioContext, AudioWorkletNode: made.AudioWorkletNode }, async function () {
        await withTracker({ found: null }, async function (tracking) {
            const given = stream();
            const shown = element();
            shown.srcObject = given;
            const watching = video.watch({ video: shown, onPicture: function onPicture() {} });
            const meter = await loudness.open({ workletAddress: "/public/w.js" });
            const tracker = await faceTracker.open({ loaderAddress: "a", binaryAddress: "b", model: new Uint8Array(1), minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
            assert.deepEqual(await turnOff({ watching: watching, meter: meter, tracker: tracker, stream: given, element: shown }), { ok: true, data: {} });
            assert.equal(watching.stopped, true);
            assert.equal(meter.context.closed, 1);
            assert.equal(tracking.closed, 1);
            assert.equal(shown.srcObject, null);
            assert.deepEqual(given.tracks.map(function stops(one) {
                return one.stopped;
            }), [1, 1]);
        });
        // A tracker that will not end does not leave the camera on.
        await withTracker({ found: null, close: false }, async function () {
            const given = stream();
            const shown = element();
            const tracker = await faceTracker.open({ loaderAddress: "a", binaryAddress: "b", model: new Uint8Array(1), minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
            assert.deepEqual(await turnOff({ watching: null, meter: null, tracker: tracker, stream: given, element: shown }), { ok: false, message: "NOT_ALL_TURNED_OFF", errors: [] });
            assert.deepEqual(given.tracks.map(function stops(one) {
                return one.stopped;
            }), [1, 1]);
        });
    });
    // With nothing on there is nothing to turn off, and the video element is left alone.
    const untouched = element();
    assert.deepEqual(await turnOff({ watching: null, meter: null, tracker: null, stream: null, element: untouched }), { ok: true, data: {} });
    assert.equal(untouched.paused, 0);
});

test("the log is handed over as a file named after when the page was opened", async function () {
    const handed = [];
    const link = { hidden: false, click: function click() {
        handed.push({ name: link.download, address: link.href });
    }, remove: function remove() {} };
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    URL.createObjectURL = function createObjectURL() {
        return "blob:a-log";
    };
    URL.revokeObjectURL = function revokeObjectURL() {};
    try {
        // The driver gives the file's address back a little later; the test does not wait for it.
        await withGlobals({ setTimeout: function setTimeout() {}, document: { createElement: function createElement() {
            return link;
        }, body: { appendChild: function appendChild() {} } } }, async function () {
            const result = saveLog({ openedAt: "2027-01-01T10:20:30.456Z", userAgent: "A browser", appVersion: "0.1.0", entries: [] });
            assert.deepEqual(result, { ok: true, data: { name: "speech-recording-20270101T102030Z.jsonl" } });
            assert.deepEqual(handed, [{ name: "speech-recording-20270101T102030Z.jsonl", address: "blob:a-log" }]);
        });
        // Where nothing can be handed over, the service says so.
        assert.deepEqual(saveLog({ openedAt: "2027-01-01T10:20:30.456Z", userAgent: "A browser", appVersion: "0.1.0", entries: [] }), { ok: false, message: "LOG_NOT_SAVED", errors: [] });
    } finally {
        URL.createObjectURL = original.create;
        URL.revokeObjectURL = original.revoke;
    }
});

//=====================
// The browser's recorder, as far as the page uses it: it is made for a
// stream and a kind of file, says when it runs, hands over what it wrote
// when it is stopped, and stops by itself when the camera does.
//======================
function fakeRecorderClass(written) {
    function FakeRecorder(stream, options) {
        const listeners = {};
        const made = {
            stream: stream,
            mimeType: options.mimeType,
            videoBitsPerSecond: 2500000,
            audioBitsPerSecond: 128000,
            state: "inactive",
            stops: 0,
            addEventListener: function addEventListener(name, listener) {
                listeners[name] = (listeners[name] || []).concat([listener]);
            },
            tell: function tell(name, event) {
                (listeners[name] || []).forEach(function call(listener) {
                    listener(event);
                });
            },
            start: function start() {
                made.state = "recording";
            },
            // What a browser does: the file first, then the word that it stopped.
            stop: function stop() {
                made.stops += 1;
                made.end();
            },
            end: function end() {
                made.state = "inactive";
                for (const part of written) {
                    made.tell("dataavailable", { data: new Blob([part]) });
                }
                made.tell("stop", {});
            }
        };
        FakeRecorder.made.push(made);
        return made;
    }
    FakeRecorder.made = [];
    FakeRecorder.isTypeSupported = function isTypeSupported(type) {
        return type.startsWith("video/webm");
    };
    return FakeRecorder;
}

test("the kind of file is the first of those named that the browser can write", async function () {
    await withGlobals({ MediaRecorder: fakeRecorderClass([]) }, async function () {
        assert.equal(recorder.pickType(["video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm"]), "video/webm;codecs=vp9,opus");
        assert.equal(recorder.pickType(["video/webm", "video/webm;codecs=vp9,opus"]), "video/webm");
        assert.equal(recorder.pickType(["video/mp4"]), null);
        assert.equal(recorder.pickType([]), null);
    });
    // A browser without a recorder can write none.
    await withGlobals({ MediaRecorder: undefined }, async function () {
        assert.equal(recorder.pickType(["video/webm"]), null);
    });
});

test("a stream is recorded into one file, with the moment it was asked for and the moment it ran", async function () {
    const Fake = fakeRecorderClass(["one ", "", "two"]);
    await withGlobals({ MediaRecorder: Fake }, async function () {
        const running = [];
        const before = performance.now();
        const recording = recorder.start({ stream: "the stream", mimeType: "video/webm", onRunning: function onRunning(told) {
            running.push(told);
        } });
        const after = performance.now();
        const made = Fake.made[0];
        assert.equal(made.stream, "the stream");
        assert.equal(made.mimeType, "video/webm");
        assert.equal(made.state, "recording");
        assert.ok(recording.calledAt >= before && recording.calledAt <= after);
        // The browser says a little later that it runs, with the time of its saying.
        assert.deepEqual(running, []);
        made.tell("start", { timeStamp: 1234.5 });
        assert.deepEqual(running, [{ at: 1234.5 }]);

        const file = await recorder.stop(recording);
        assert.equal(made.stops, 1);
        // A part of no bytes is left out; the rest are one file, in order.
        assert.equal(await file.blob.text(), "one two");
        assert.equal(file.blob.type, "video/webm");
        assert.deepEqual([file.mimeType, file.videoBitsPerSecond, file.audioBitsPerSecond], ["video/webm", 2500000, 128000]);
        assert.deepEqual(Array.from(await recorder.bytesOf(new Blob(["AB"]))), [65, 66]);
    });
});

test("a recorder that stopped by itself gives what it had written, and is not stopped again", async function () {
    const Fake = fakeRecorderClass(["until the camera went"]);
    await withGlobals({ MediaRecorder: Fake }, async function () {
        const recording = recorder.start({ stream: "the stream", mimeType: "video/webm", onRunning: function onRunning() {} });
        Fake.made[0].end();
        const file = await recorder.stop(recording);
        assert.equal(Fake.made[0].stops, 0);
        assert.equal(await file.blob.text(), "until the camera went");
    });
});

test("a video is kept through services that do not throw: started, ended with its name and mark, and saved", async function () {
    const Fake = fakeRecorderClass(["the video"]);
    await withGlobals({ MediaRecorder: Fake }, async function () {
        const started = startVideo({ stream: "the stream", types: ["video/mp4", "video/webm;codecs=vp9,opus"], onRunning: function onRunning() {} });
        assert.equal(started.ok, true);
        assert.equal(started.data.mimeType, "video/webm;codecs=vp9,opus");
        assert.equal(typeof started.data.recording.calledAt, "number");

        const ended = await endVideo({ recording: started.data.recording, openedAt: "2027-01-01T10:20:30.456Z", number: 3 });
        assert.equal(ended.ok, true);
        assert.equal(ended.data.name, "speech-recording-20270101T102030Z-3.webm");
        assert.equal(ended.data.bytes, 9);
        assert.equal(ended.data.sha256, require("node:crypto").createHash("sha256").update("the video").digest("hex"));
        assert.equal(await ended.data.blob.text(), "the video");
        assert.deepEqual([ended.data.mimeType, ended.data.videoBitsPerSecond, ended.data.audioBitsPerSecond], ["video/webm;codecs=vp9,opus", 2500000, 128000]);

        // No kind the browser can write; and a recorder that cannot be made.
        assert.deepEqual(startVideo({ stream: "the stream", types: ["video/mp4"], onRunning: function onRunning() {} }), { ok: false, message: "VIDEO_NOT_WRITTEN_HERE", errors: [] });
    });
    function Refusing() {
        throw new Error("No recorder for this stream");
    }
    Refusing.isTypeSupported = function isTypeSupported() {
        return true;
    };
    await withGlobals({ MediaRecorder: Refusing }, async function () {
        assert.deepEqual(startVideo({ stream: "the stream", types: ["video/mp4"], onRunning: function onRunning() {} }), { ok: false, message: "VIDEO_NOT_STARTED", errors: [] });
    });
    // A file of no bytes is not kept, and neither is one that cannot be ended.
    await withGlobals({ MediaRecorder: fakeRecorderClass([]) }, async function () {
        const empty = startVideo({ stream: "the stream", types: ["video/webm"], onRunning: function onRunning() {} });
        assert.deepEqual(await endVideo({ recording: empty.data.recording, openedAt: "2027-01-01T10:20:30.456Z", number: 1 }), { ok: false, message: "VIDEO_NOT_KEPT", errors: [] });
    });
    assert.deepEqual(await endVideo({ recording: null, openedAt: "2027-01-01T10:20:30.456Z", number: 1 }), { ok: false, message: "VIDEO_NOT_KEPT", errors: [] });
});

test("a video is handed over as the file it is, under its own name", async function () {
    const handed = [];
    const link = { hidden: false, click: function click() {
        handed.push({ name: link.download, address: link.href });
    }, remove: function remove() {} };
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    const made = [];
    URL.createObjectURL = function createObjectURL(blob) {
        made.push(blob);
        return "blob:a-video";
    };
    URL.revokeObjectURL = function revokeObjectURL() {};
    const video = new Blob(["the video"], { type: "video/mp4" });
    try {
        await withGlobals({ setTimeout: function setTimeout() {}, document: { createElement: function createElement() {
            return link;
        }, body: { appendChild: function appendChild() {} } } }, async function () {
            assert.deepEqual(saveVideo({ name: "speech-recording-20270101T102030Z-1.mp4", blob: video }), { ok: true, data: { name: "speech-recording-20270101T102030Z-1.mp4" } });
            assert.deepEqual(handed, [{ name: "speech-recording-20270101T102030Z-1.mp4", address: "blob:a-video" }]);
            // The very file, not a copy written again.
            assert.equal(made[0], video);
        });
        assert.deepEqual(saveVideo({ name: "speech-recording-20270101T102030Z-1.mp4", blob: video }), { ok: false, message: "VIDEO_NOT_SAVED", errors: [] });
    } finally {
        URL.createObjectURL = original.create;
        URL.revokeObjectURL = original.revoke;
    }
});
