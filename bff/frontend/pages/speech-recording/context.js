"use strict";

const contextFactory = require("frontend/context_factory");

//=====================
// What the page of the speech recording knows.
// - state: idle, starting, ready, recording, lost, failed
// - stream, tracker, meter, watching: the camera and the microphone, the
//   face tracker, the measure of the sound and the telling of pictures,
//   each null while it is off
// - facts, trackerFacts: what the browser says it gives, and which tracker
//   runs and how long it took to start
// - live: what the last picture and the last window of sound gave, for
//   the eye
// - tally: the count of the last recording; recordings: how many were
//   started
// - clockTimer: what writes, once a second while a recording runs, how
//   the sound's clock and the page's stand to each other
// - video: the keeping of the video and the sound of the recording that
//   runs, null while none is kept; finishing: how many kept videos are
//   being put together after their recording ended; videoFailure: why the
//   last recording's video was not kept
// - videos: the videos the page holds, each { number, name, blob, bytes,
//   saved }, until the person saves them or closes the page
//
// What the page asks for and works with. Each is the page's own choice
// until a rule of the project names it, and each is written in the log:
// - videoAsked: the camera's size and pace. More pictures a second put a
//   mark nearer to where the lips were; a camera gives what it can.
// - audioAsked: the sound as the microphone gives it, with none of the
//   browser's changes for calls (echo and noise taken out, loudness
//   evened), which would change the very thing that is measured.
// - confidences: the tracker's own three, at the tracker's own values.
// - points: which of the tracker's 478 points of a face the log keeps:
//   the 40 of the lips, 20 of the outer edge and then 20 of the inner (a
//   test holds them to the tracker's own list of the lips), and ten that
//   say where the head is: the corners of the eyes, between the eyes, the
//   tip of the nose, the chin, the top of the forehead and the sides of
//   the face. Far fewer points than a face is drawn from, and enough for
//   the mouth.
// - windowsASecond: how many windows a second the sound is measured in.
// - videoTypes: the kinds of file a video is kept in, the most wanted
//   first. WebM with VP8 and Opus comes first because its sound stood
//   nearest its picture when it was tried: with a drawn picture that
//   flashes and a tone that beeps at the same moment, the flash was found
//   in the file within 4 ms of where the log puts it in every kind, and
//   the beep some 10 ms after it in WebM (VP8 or VP9), some 43 ms after
//   in MP4 with AAC, and 70 ms before in MP4 with Opus. VP8 asks less of
//   the processor than VP9, and the face tracker needs the processor.
//   MP4 is for a browser that writes no WebM. A Mac's own player does not
//   open WebM; a browser does. Every kind loses some of the picture and
//   of the sound to make the file small: the video is for a person to
//   see and hear a repetition, and for a tracker to be run on again, and
//   is not the sound a measure of the voice should be taken from.
//
// - log: everything that happened, in order, as the saved file holds it
// - savedEntries: how much of the log is in a file the person saved
//======================
module.exports = contextFactory({
    language: "",
    texts: {},
    appVersion: "",
    openedAt: "",
    browserReady: false,
    browserState: null,
    state: "idle",
    failure: null,
    stream: null,
    tracker: null,
    meter: null,
    watching: null,
    facts: null,
    trackerFacts: null,
    live: { face: null, lipGap: null, rms: null },
    tally: null,
    recordings: 0,
    clockTimer: null,
    video: null,
    finishing: 0,
    videoFailure: null,
    videos: [],
    videoTypes: ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm", "video/mp4;codecs=avc1,mp4a.40.2"],
    videoAsked: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } },
    audioAsked: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    confidences: { detection: 0.5, presence: 0.5, tracking: 0.5 },
    points: [
        61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409,
        78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415,
        33, 133, 362, 263, 168, 1, 152, 10, 234, 454
    ],
    windowsASecond: 100,
    log: [],
    savedEntries: 0
});
