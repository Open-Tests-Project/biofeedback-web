"use strict";

const context = require("frontend/pages/speech-recording/context");
const elements = require("frontend/pages/speech-recording/elements_registry");
const assets = require("frontend/pages/speech-recording/assets");
const translate = require("frontend/utils/i18n");
const formatValues = require("frontend/src/features/formatValues");
const describeBrowser = require("frontend/pages/speech-recording/src/features/describeBrowser");
const describeState = require("frontend/pages/speech-recording/src/features/describeState");
const describeFacts = require("frontend/pages/speech-recording/src/features/describeFacts");
const describeLive = require("frontend/pages/speech-recording/src/features/describeLive");
const describeTally = require("frontend/pages/speech-recording/src/features/describeTally");
const describeVideo = require("frontend/pages/speech-recording/src/features/describeVideo");
const lipGap = require("frontend/pages/speech-recording/src/features/lipGap");
const newTally = require("frontend/pages/speech-recording/src/features/newTally");
const addPictureToTally = require("frontend/pages/speech-recording/src/features/addPictureToTally");
const addWindowToTally = require("frontend/pages/speech-recording/src/features/addWindowToTally");
const pictureLine = require("frontend/pages/speech-recording/src/features/pictureLine");
const readPhrase = require("frontend/pages/speech-recording/src/features/readPhrase");
const checkBrowserService = require("frontend/pages/speech-recording/src/services/checkBrowser");
const openCameraService = require("frontend/pages/speech-recording/src/services/openCamera");
const openTrackerService = require("frontend/pages/speech-recording/src/services/openTracker");
const openMeterService = require("frontend/pages/speech-recording/src/services/openMeter");
const watchPicturesService = require("frontend/pages/speech-recording/src/services/watchPictures");
const trackPictureService = require("frontend/pages/speech-recording/src/services/trackPicture");
const readClockService = require("frontend/pages/speech-recording/src/services/readClock");
const turnOffService = require("frontend/pages/speech-recording/src/services/turnOff");
const saveLogService = require("frontend/pages/speech-recording/src/services/saveLog");
const startVideoService = require("frontend/pages/speech-recording/src/services/startVideo");
const endVideoService = require("frontend/pages/speech-recording/src/services/endVideo");
const saveVideoService = require("frontend/pages/speech-recording/src/services/saveVideo");

//=====================
// The glue of the speech recording: it listens to the buttons, to the
// camera and to the measure of the sound, keeps what happens in the store
// and in the log, and writes the page. What is said and what may be
// pressed is decided by the features.
//======================

//=====================
// A line of the page from { textKey, values }. Text is written as text,
// and only when it is not what the line says already: the page is written
// again at every picture, and a line that is read aloud when it changes
// must not be read aloud thirty times a second.
//======================
function write(name, line) {
    const element = elements.get(name);
    const text = translate(context.texts, line.textKey, formatValues(line.values, context.language));
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

function render() {

    const state = describeState({
        state: context.state,
        failure: context.failure,
        browserReady: context.browserReady,
        hasPhrase: readPhrase(elements.get("phrase_input").value).ok,
        hasLog: context.log.length > 0,
        finishing: context.finishing > 0
    });
    write("state_status", state);
    elements.get("state_status").dataset.state = state.state;
    elements.get("turn_on_button").disabled = !state.canTurnOn;
    elements.get("turn_off_button").disabled = !state.canTurnOff;
    elements.get("start_button").disabled = !state.canStart;
    elements.get("stop_button").disabled = !state.canStop;
    elements.get("phrase_input").disabled = !state.canType;
    elements.get("keep_input").disabled = !state.canType;
    elements.get("save_button").disabled = !state.canSave;

    const video = describeVideo({ running: context.video !== null, finishing: context.finishing, failure: context.videoFailure, videos: context.videos });
    write("tally_video", video);
    elements.get("save_video_button").disabled = !video.canSave;

    // The notice about the browser is there only when something is wrong.
    const notice = elements.get("browser_notice");
    notice.hidden = context.browserState === null || context.browserState.state === "ok";
    if (context.browserState !== null) {
        write("browser_notice", context.browserState);
    }

    const facts = describeFacts({ facts: context.facts, tracker: context.trackerFacts });
    write("camera_facts", facts.camera);
    write("microphone_facts", facts.microphone);
    write("processing_facts", facts.processing);
    write("tracker_facts", facts.tracker);

    const live = describeLive(context.live);
    write("live_face", live.face);
    write("live_lips", live.lips);
    write("live_level", live.level);

    const tally = describeTally(context.tally);
    write("tally_duration", tally.duration);
    write("tally_pictures", tally.pictures);
    write("tally_without_face", tally.withoutFace);
    write("tally_not_given", tally.notGiven);
    write("tally_track", tally.track);
    write("tally_windows", tally.windows);
}

//=====================
// How the sound's own count of samples and the page's clock stand to each
// other, as the browser says it now. A line at the start of a recording,
// one every second and one at the end: the two clocks are not the same
// clock, and the lines are what a later rule will hold them together by.
//======================
function logClock() {
    const clock = readClockService({ meter: context.meter });
    if (clock.ok) {
        context.log.push({
            type: "clock",
            t: clock.data.at,
            contextTime: clock.data.contextTime,
            performanceTime: clock.data.performanceTime,
            currentTime: clock.data.currentTime,
            baseLatency: clock.data.baseLatency,
            outputLatency: clock.data.outputLatency
        });
    }
}

//=====================
// Ends the keeping of a recording's video and sound: the file is put
// together, its bytes are marked, and the log says which file it is. The
// page holds the file until the person saves it.
//======================
async function finishVideo(kept) {
    context.finishing += 1;
    const ended = await endVideoService({ recording: kept.recording, openedAt: context.openedAt, number: kept.number });
    context.finishing -= 1;
    if (ended.ok) {
        context.log.push({
            type: "video-ended",
            t: performance.now(),
            number: kept.number,
            file: ended.data.name,
            mimeType: ended.data.mimeType,
            bytes: ended.data.bytes,
            sha256: ended.data.sha256,
            videoBitsPerSecond: ended.data.videoBitsPerSecond,
            audioBitsPerSecond: ended.data.audioBitsPerSecond
        });
        context.videos.push({ number: kept.number, name: ended.data.name, blob: ended.data.blob, bytes: ended.data.bytes, saved: false });
    } else {
        context.log.push({ type: "video-failed", t: performance.now(), number: kept.number, reason: ended.message });
        context.videoFailure = ended.message;
    }
    render();
}

// Ends the recording that runs, if one does, and says in the log why.
function endRecording(reason) {
    if (context.state !== "recording") {
        return;
    }
    clearInterval(context.clockTimer);
    context.clockTimer = null;
    logClock();
    context.log.push({ type: "recording-ended", t: performance.now(), number: context.recordings, reason: reason });
    if (context.video !== null) {
        const kept = context.video;
        context.video = null;
        // The recorder is told to stop now, before the camera is given
        // back; the file comes a moment later, and nothing waits for it.
        void finishVideo(kept);
    }
}

// Turns off whatever is on and forgets it.
async function release() {
    const held = { watching: context.watching, meter: context.meter, tracker: context.tracker, stream: context.stream, element: elements.get("preview") };
    context.watching = null;
    context.meter = null;
    context.tracker = null;
    context.stream = null;
    context.facts = null;
    context.trackerFacts = null;
    context.live = { face: null, lipGap: null, rms: null };
    await turnOffService(held);
}

// Whatever went wrong, nothing is left on, and the log and the page say it.
async function stopBecause(state, reason) {
    endRecording(reason);
    context.log.push({ type: state, t: performance.now(), reason: reason });
    context.state = state;
    context.failure = reason;
    render();
    await release();
    render();
}

//=====================
// What the camera calls, for every picture it shows. The face is looked
// for in every picture, recording or not, so that the person sees whether
// the camera finds their mouth before they start. Only the pictures of a
// recording go into the log, each as the tracker gave it.
//======================
function onPicture(picture) {
    if (context.tracker === null) {
        return;
    }
    const before = performance.now();
    const tracked = trackPictureService({ tracker: context.tracker, element: elements.get("preview"), atMs: picture.at });
    const trackMs = performance.now() - before;
    if (!tracked.ok) {
        // Nothing waits for the turning off: it lets no error out.
        void stopBecause("failed", tracked.message);
        return;
    }
    context.live = { face: tracked.data.landmarks !== null, lipGap: lipGap(tracked.data.landmarks), rms: context.live.rms };
    if (context.state === "recording") {
        context.log.push(pictureLine({ picture: picture, found: tracked.data, points: context.points, trackMs: trackMs }));
        addPictureToTally({ tally: context.tally, picture: picture, face: tracked.data.landmarks !== null, trackMs: trackMs });
    }
    render();
}

// What the measure of the sound calls, a hundred times a second. The page
// is written again at the next picture, not here.
function onWindow(window) {
    context.live = { face: context.live.face, lipGap: context.live.lipGap, rms: window.rms };
    if (context.state === "recording") {
        context.log.push({ type: "loudness", t: window.receivedAt, frame: window.frame, rms: window.rms, peak: window.peak });
        addWindowToTally({ tally: context.tally, window: window });
    }
}

function onLost() {
    if (context.state === "ready" || context.state === "recording" || context.state === "starting") {
        void stopBecause("lost", "MEDIA_ENDED");
    }
}

const callbacks = {

    //=====================
    // The camera and the microphone, then the face tracker, then the
    // measure of the sound, each written in the log as it was given. When
    // one of them does not start, what was started before it is turned
    // off again.
    //======================
    turnOn: async function turnOnPressed() {
        context.state = "starting";
        context.failure = null;
        context.log.push({ type: "asked", t: performance.now(), video: context.videoAsked, audio: context.audioAsked });
        render();

        const camera = await openCameraService({ video: context.videoAsked, audio: context.audioAsked, element: elements.get("preview"), onLost: onLost });
        if (!camera.ok) {
            await stopBecause("failed", camera.message);
            return;
        }
        context.stream = camera.data.stream;
        context.facts = camera.data.facts;
        context.log.push({ type: "camera-on", t: performance.now(), video: camera.data.facts.video, audio: camera.data.facts.audio });
        render();

        const before = performance.now();
        const tracker = await openTrackerService({
            loaderAddress: assets.trackerLoader,
            binaryAddress: assets.trackerBinary,
            modelAddress: assets.faceModel,
            minFaceDetectionConfidence: context.confidences.detection,
            minFacePresenceConfidence: context.confidences.presence,
            minTrackingConfidence: context.confidences.tracking
        });
        // The camera may have stopped while the tracker was started.
        if (context.state !== "starting") {
            await turnOffService({ watching: null, meter: null, tracker: tracker.ok ? tracker.data.tracker : null, stream: null, element: elements.get("preview") });
            return;
        }
        if (!tracker.ok) {
            await stopBecause("failed", tracker.message);
            return;
        }
        context.tracker = tracker.data.tracker;
        context.trackerFacts = { loadMs: performance.now() - before };
        context.log.push(Object.assign({ type: "tracker-ready", t: performance.now() }, tracker.data.facts, {
            confidences: context.confidences,
            points: context.points,
            loadMs: context.trackerFacts.loadMs
        }));

        const meter = await openMeterService({ stream: context.stream, workletAddress: assets.loudnessWorklet, windowsASecond: context.windowsASecond, onWindow: onWindow });
        if (context.state !== "starting") {
            await turnOffService({ watching: null, meter: meter.ok ? meter.data.meter : null, tracker: null, stream: null, element: elements.get("preview") });
            return;
        }
        if (!meter.ok) {
            await stopBecause("failed", meter.message);
            return;
        }
        context.meter = meter.data.meter;
        context.log.push({ type: "meter-ready", t: performance.now(), sampleRate: meter.data.facts.sampleRate, windowSamples: meter.data.facts.windowSamples });

        const watching = watchPicturesService({ element: elements.get("preview"), onPicture: onPicture });
        if (!watching.ok) {
            await stopBecause("failed", watching.message);
            return;
        }
        context.watching = watching.data.watching;
        context.state = "ready";
        render();
    },

    turnOff: async function turnOffPressed() {
        endRecording("turned-off");
        context.log.push({ type: "off", t: performance.now() });
        context.state = "idle";
        render();
        await release();
        render();
    },

    start: function startPressed() {
        const phrase = readPhrase(elements.get("phrase_input").value);
        if (context.state !== "ready" || !phrase.ok) {
            return;
        }
        const now = performance.now();
        context.recordings += 1;
        context.tally = newTally({ startedAt: now });
        context.log.push({ type: "recording-started", t: now, number: context.recordings, phrase: phrase.phrase });
        context.state = "recording";
        context.videoFailure = null;
        logClock();
        if (elements.get("keep_input").checked) {
            const number = context.recordings;
            const video = startVideoService({
                stream: context.stream,
                types: context.videoTypes,
                onRunning: function videoRuns(told) {
                    context.log.push({ type: "video-running", t: told.at, number: number });
                }
            });
            if (video.ok) {
                context.video = { recording: video.data.recording, number: number };
                // The time of this line is the moment the recorder was
                // asked to start: where the video's own time begins.
                context.log.push({ type: "video-started", t: video.data.recording.calledAt, number: number, mimeType: video.data.mimeType });
            } else {
                context.log.push({ type: "video-failed", t: performance.now(), number: number, reason: video.message });
                context.videoFailure = video.message;
            }
        }
        context.clockTimer = setInterval(logClock, 1000);
        render();
    },

    stop: function stopPressed() {
        endRecording("stopped");
        context.state = "ready";
        render();
    },

    save: function savePressed() {
        const entries = context.log.length;
        const result = saveLogService({
            openedAt: context.openedAt,
            userAgent: navigator.userAgent,
            appVersion: context.appVersion,
            entries: context.log
        });
        if (result.ok) {
            context.savedEntries = entries;
        }
    },

    // One video at a click, the earliest that is not saved yet: a
    // browser lets a page hand over one file for each press.
    saveVideo: function saveVideoPressed() {
        const video = context.videos.find(function notSaved(one) {
            return !one.saved;
        });
        if (video === undefined) {
            return;
        }
        const result = saveVideoService({ name: video.name, blob: video.blob });
        if (result.ok) {
            video.saved = true;
            // The page holds the file no longer: it is the person's now.
            video.blob = null;
        }
        render();
    },

    // Whether a phrase is typed decides whether a recording can start.
    typed: function phraseTyped() {
        render();
    },

    //=====================
    // What the page recorded lives in the page: closing or reloading it
    // loses what was not saved. The browser asks the person before it does,
    // in its own words.
    //======================
    leaving: function leavingPage(event) {
        const videoWaits = context.videos.some(function notSaved(video) {
            return !video.saved;
        });
        if (context.log.length > context.savedEntries || videoWaits) {
            event.preventDefault();
        }
    },

    // A hidden page is shown no picture, so a recording has a hole there.
    visibility: function visibilityChanged() {
        context.log.push({ type: "visibility", t: performance.now(), state: document.visibilityState });
    }
};

module.exports = {
    init: async function init() {

        const handed = JSON.parse(elements.get("client_data").textContent);
        context.language = handed.language;
        context.texts = handed.texts;
        context.appVersion = handed.appVersion;
        // When the page was opened: the zero of every time in the log.
        context.openedAt = new Date(performance.timeOrigin).toISOString();

        elements.get("turn_on_button").addEventListener("click", callbacks.turnOn);
        elements.get("turn_off_button").addEventListener("click", callbacks.turnOff);
        elements.get("start_button").addEventListener("click", callbacks.start);
        elements.get("stop_button").addEventListener("click", callbacks.stop);
        elements.get("save_button").addEventListener("click", callbacks.save);
        elements.get("save_video_button").addEventListener("click", callbacks.saveVideo);
        elements.get("phrase_input").addEventListener("input", callbacks.typed);
        document.addEventListener("visibilitychange", callbacks.visibility);
        window.addEventListener("beforeunload", callbacks.leaving);
        render();

        const browser = await checkBrowserService();
        // A browser that cannot even be asked is one that cannot do it.
        const abilities = browser.ok ? browser.data : { isSecureContext: true, hasMedia: false, hasPictureTimes: false, hasAudioThread: false };
        context.browserState = describeBrowser(abilities);
        context.browserReady = context.browserState.state === "ok";
        render();
    }
};
