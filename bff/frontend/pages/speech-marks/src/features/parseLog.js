"use strict";

const FORMAT = "open-tests/biofeedback-speech-recording-log";
// What a recording keeps of the lines between its start and its end.
const KEPT = { picture: "pictures", loudness: "windows", clock: "clocks" };

/**
 * Feature: a saved log of the speech recording, read back: the recordings
 * it holds, each with its pictures, its windows of sound and what the
 * browser said of the two clocks. Pure.
 *
 * A recording takes the tracker's list of points and the sound's rate
 * from the lines that stood before its start: a log can hold the camera
 * turned on more than once. A recording whose end is not in the file (the
 * page was closed) is taken as far as it goes.
 *
 * A recording whose video and sound were kept says so in two lines: where
 * the video's own time begins on the log's clock ("video-started"), and,
 * once the file was put together, its name, its size and the SHA-256 of
 * its bytes ("video-ended", which comes after the recording's end and
 * names the recording by its number). A log saved before videos were
 * kept, or with the box unticked, has neither.
 *
 * @param {string} text - The file, one JSON object on each line
 * @returns {Object} { ok: true, data: { openedAt, appVersion, recordings } },
 *   each recording { number, phrase, startedAt, endedAt, points,
 *   sampleRate, pictures, windows, clocks, video }, the video null or
 *   { startedAt, file, bytes, sha256 } with the last three null while
 *   the log does not name the file; or { ok: false, reason }
 *   with the reason "not-a-log", "version" or "no-recording"
 */
module.exports = function parseLogFeature(text) {

    const lines = [];
    for (const written of text.split("\n")) {
        if (written.trim() === "") {
            continue;
        }
        let line = null;
        try {
            line = JSON.parse(written);
        } catch (error) {
            return { ok: false, reason: "not-a-log" };
        }
        if (line === null || typeof line !== "object" || Array.isArray(line)) {
            return { ok: false, reason: "not-a-log" };
        }
        lines.push(line);
    }
    if (lines.length === 0 || lines[0].format !== FORMAT) {
        return { ok: false, reason: "not-a-log" };
    }
    if (lines[0].formatVersion !== 1) {
        return { ok: false, reason: "version" };
    }

    const recordings = [];
    let points = null;
    let sampleRate = null;
    let current = null;
    for (const line of lines.slice(1)) {
        if (line.type === "tracker-ready" && Array.isArray(line.points)) {
            points = line.points;
        } else if (line.type === "meter-ready" && typeof line.sampleRate === "number") {
            sampleRate = line.sampleRate;
        } else if (line.type === "recording-started" && typeof line.t === "number") {
            current = {
                number: line.number,
                phrase: typeof line.phrase === "string" ? line.phrase : "",
                startedAt: line.t,
                endedAt: line.t,
                points: points,
                sampleRate: sampleRate,
                pictures: [],
                windows: [],
                clocks: [],
                video: null
            };
            recordings.push(current);
        } else if (current !== null && line.type === "video-started" && typeof line.t === "number") {
            current.video = { startedAt: line.t, file: null, bytes: null, sha256: null };
        } else if (line.type === "video-ended") {
            const of = recordings.findLast(function sameNumber(recording) {
                return recording.number === line.number && recording.video !== null;
            });
            if (of !== undefined && typeof line.file === "string" && typeof line.sha256 === "string" && typeof line.bytes === "number") {
                of.video = { startedAt: of.video.startedAt, file: line.file, bytes: line.bytes, sha256: line.sha256 };
            }
        } else if (current !== null && line.type === "recording-ended" && typeof line.t === "number") {
            current.endedAt = line.t;
            current = null;
        } else if (current !== null && Object.hasOwn(KEPT, line.type) && typeof line.t === "number") {
            current[KEPT[line.type]].push(line);
            current.endedAt = Math.max(current.endedAt, line.t);
        }
    }
    if (recordings.length === 0) {
        return { ok: false, reason: "no-recording" };
    }
    return { ok: true, data: { openedAt: lines[0].openedAt, appVersion: lines[0].appVersion, recordings: recordings } };
};
