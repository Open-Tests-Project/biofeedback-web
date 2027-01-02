"use strict";

const buildLog = require("frontend/pages/speech-recording/src/features/buildLog");
const recordingContext = require("frontend/pages/speech-recording/context");

// A saved speech recording that nobody made: the text of a log as the
// recording page writes it, with a face that is drawn and a voice that is
// a number. No person's face or voice is in it.
//
// The face: the eyes' outer corners stand still, 128 px apart in a
// picture of 640 by 480, and the two middle points of the outer lips
// move apart and together. A repetition is three openings one after the
// other, each "openingMs" long and as high as "heights" says (in measures
// of the face), the lips closed (0.05) before and after. A picture is
// taken every 40 ms and reaches the page 25 ms later. The voice is loud
// while a repetition lasts and quiet otherwise, in windows of 10 ms whose
// own clock is 3 s behind the page's.
//
// With an opening of 400 ms the lips open fastest 100 ms after its start,
// between two pictures: the marks the page proposes for a repetition are
// 100 ms and 900 ms after its start.

const PICTURE_MS = 40;
const ARRIVES_MS = 25;
const WINDOW_MS = 10;
const SAMPLE_RATE = 48000;
const SOUND_BEHIND_MS = 3000;
const CLOSED = 0.05;
const FACE = { width: 640, height: 480, left: 0.4, right: 0.6 };

function openingAt(ms, repetitions) {
    for (const repetition of repetitions) {
        const into = ms - repetition.atMs;
        if (into >= 0 && into < repetition.openingMs * repetition.heights.length) {
            const which = Math.floor(into / repetition.openingMs);
            const share = (into - which * repetition.openingMs) / repetition.openingMs;
            return CLOSED + repetition.heights[which] * Math.sin(Math.PI * share) ** 2;
        }
    }
    return CLOSED;
}

function voiceAt(ms, repetitions) {
    return repetitions.some(function during(repetition) {
        return ms >= repetition.atMs && ms < repetition.atMs + repetition.openingMs * repetition.heights.length;
    });
}

// The lines of one recording. Times in "recording" are counted from its start.
function recordingLines(recording, points) {
    const lines = [{ type: "recording-started", t: recording.startedAt, number: recording.number, phrase: recording.phrase }];
    const timed = [{
        type: "clock", t: recording.startedAt, contextTime: (recording.startedAt - SOUND_BEHIND_MS) / 1000,
        performanceTime: recording.startedAt, currentTime: (recording.startedAt - SOUND_BEHIND_MS) / 1000, baseLatency: 0.005, outputLatency: 0.02
    }];
    const without = recording.withoutFace || [];
    const missing = recording.missing || [];
    for (let number = 0; number * PICTURE_MS <= recording.lengthMs; number += 1) {
        const ms = number * PICTURE_MS;
        if (missing.includes(number)) {
            continue;
        }
        // The lips' opening in measures of the face, as a share of the picture's height.
        const apart = openingAt(ms, recording.repetitions) * (FACE.right - FACE.left) * FACE.width / FACE.height;
        const face = points.map(function point(name) {
            if (name === 0) {
                return [0.5, 0.6 - apart / 2, -0.01];
            }
            if (name === 17) {
                return [0.5, 0.6 + apart / 2, -0.02];
            }
            if (name === 33) {
                return [FACE.left, 0.4, 0.03];
            }
            if (name === 263) {
                return [FACE.right, 0.4, 0.03];
            }
            return [0.5, 0.5, 0];
        });
        const taken = recording.startedAt + ms;
        timed.push({
            type: "picture", t: taken + ARRIVES_MS, presented: number + 1, captureTime: taken, presentationTime: taken + 20,
            mediaTime: ms / 1000, width: FACE.width, height: FACE.height, trackMs: 12,
            points: without.includes(number) ? null : face, matrix: null
        });
    }
    for (let ms = 0; ms <= recording.lengthMs; ms += WINDOW_MS) {
        const loud = voiceAt(ms, recording.repetitions);
        timed.push({
            type: "loudness", t: recording.startedAt + ms, frame: (recording.startedAt + ms - SOUND_BEHIND_MS) * SAMPLE_RATE / 1000,
            rms: loud ? 0.1 : 0.001, peak: loud ? 0.2 : 0.002
        });
    }
    timed.sort(function byTime(one, other) {
        return one.t - other.t;
    });
    // A video that was kept: asked for 2 ms after the recording began,
    // running 60 ms later, and put together half a second after the end.
    const video = recording.video === undefined ? null : recording.video;
    if (video !== null) {
        lines.push({ type: "video-started", t: video.startedAt, number: recording.number, mimeType: "video/webm" });
        timed.push({ type: "video-running", t: video.startedAt + 60, number: recording.number });
        timed.sort(function byTime(one, other) {
            return one.t - other.t;
        });
    }
    const after = [];
    if (recording.ended !== false) {
        after.push({ type: "recording-ended", t: recording.startedAt + recording.lengthMs + 30, number: recording.number, reason: "stopped" });
    }
    if (video !== null && typeof video.sha256 === "string") {
        after.push({
            type: "video-ended", t: recording.startedAt + recording.lengthMs + 500, number: recording.number, file: video.file, mimeType: "video/webm",
            bytes: video.bytes, sha256: video.sha256, videoBitsPerSecond: 2500000, audioBitsPerSecond: 128000
        });
    }
    return lines.concat(timed, after);
}

// Four repetitions of one phrase, alike and not the same.
const USUAL = {
    number: 1,
    phrase: "Buy Bobby a puppy",
    startedAt: 5000,
    lengthMs: 9000,
    repetitions: [
        { atMs: 1000, openingMs: 400, heights: [0.30, 0.20, 0.25] },
        { atMs: 3000, openingMs: 400, heights: [0.28, 0.24, 0.25] },
        { atMs: 5000, openingMs: 400, heights: [0.32, 0.18, 0.27] },
        { atMs: 7000, openingMs: 400, heights: [0.30, 0.22, 0.22] }
    ]
};

/**
 * @param {Object} [options]
 * @param {Array<Object>} [options.recordings] - Each { number, phrase,
 *   startedAt, lengthMs, repetitions, withoutFace, missing, ended, video }:
 *   the last four say which pictures have no face, which are not there,
 *   whether the recording's end is written, and whether a video was kept:
 *   { startedAt } for one the log does not name, with { file, bytes,
 *   sha256 } for one it names. Without it, one recording of four
 *   repetitions and no video.
 * @param {Array<number>} [options.points] - The points the tracker's line
 *   names; without it, the recording page's own.
 * @returns {string} The text of the log
 */
function makeSpeechLog(options) {
    const asked = options === undefined ? {} : options;
    const points = asked.points === undefined ? recordingContext.points : asked.points;
    const recordings = asked.recordings === undefined ? [USUAL] : asked.recordings;
    let entries = [
        { type: "asked", t: 900, video: { width: FACE.width, height: FACE.height, frameRate: 25 }, audio: { sampleRate: SAMPLE_RATE } },
        { type: "camera-on", t: 1500, video: { width: FACE.width, height: FACE.height, frameRate: 25 }, audio: { sampleRate: SAMPLE_RATE, channelCount: 1 } },
        {
            type: "tracker-ready", t: 2500, package: "@mediapipe/tasks-vision", packageVersion: "0.10.0", delegate: "CPU", modelSHA256: "00",
            confidences: { detection: 0.5, presence: 0.5, tracking: 0.5 }, points: points, loadMs: 800
        },
        { type: "meter-ready", t: 2600, sampleRate: SAMPLE_RATE, windowSamples: SAMPLE_RATE * WINDOW_MS / 1000 }
    ];
    for (const recording of recordings) {
        entries = entries.concat(recordingLines(recording, points));
    }
    return buildLog({ openedAt: "2027-01-01T10:20:30.456Z", userAgent: "A browser of the tests", appVersion: "0.1.0", entries: entries.concat([{ type: "off", t: 60000 }]) });
}

makeSpeechLog.USUAL = USUAL;

module.exports = makeSpeechLog;
