"use strict";

const contextFactory = require("frontend/context_factory");

//=====================
// What the page of the marks knows.
// - state: none, open, failed; failure: why a file was not opened
// - file: the name and the fingerprint of the file that is open
// - log: what the file holds, read back; recordingPlace: which of its
//   recordings is shown, counted from 0
// - lips, loudness: the two signals of that recording
// - marks: where each repetition begins and ends, with what the page
//   proposed for it; measured: what the marks give
// - chosen: the start or the end a click on the drawing moves
// - changed: whether a person changed a mark since the marks were saved
// - video: the video of the recording shown that is open, { name,
//   address, watching }, or null; videoFailure: why a file chosen for it
//   was not opened, or why it was not played
// - playing: { untilMs } while the video is played for one repetition and
//   stops at its end; null when it is not, or is played with its own
//   controls. asked: how many times a repetition was asked to be played,
//   so that an answer that comes late is known for an old one
//
// What the page works with. Each is the page's own choice, each is
// written in the file of the marks, and a test holds the settings of the
// two rules to the usual ones of the shared repository:
// - signal: which of the tracker's points are the lips and the measure of
//   the face. 0 and 17 are the middle of the outer edge of the upper and
//   of the lower lip, where the laboratory the index comes from sticks its
//   markers; 33 and 263 are the outer corners of the eyes. The depth is
//   left out, and a picture's time is the time it was taken.
// - cut, index: the settings of the two shared rules.
// - unitsASecond: how wide a second is drawn. At 200 a camera's picture
//   is some 7 units from the next, and a mark can be put between two.
// - bands: where each signal is drawn, from the top; ticksAt: where the
//   seconds are written; labelsAt: where a repetition's number is
//   written; chartHeight: the drawing's height.
// - overlay: the small drawing of the repetitions over one another, in
//   its own units, and how many points of each line are drawn.
//======================
module.exports = contextFactory({
    language: "",
    texts: {},
    appVersion: "",
    state: "none",
    failure: null,
    file: null,
    log: null,
    recordingPlace: 0,
    lips: null,
    loudness: [],
    marks: [],
    measured: null,
    chosen: null,
    changed: false,
    video: null,
    videoFailure: null,
    playing: null,
    asked: 0,
    signal: { upper: 0, lower: 17, left: 33, right: 263, depth: "left-out", time: "captureTime" },
    cut: { values: 1000, longestGapMs: 50 },
    index: { points: 1000, firstPoint: 20, step: 20, order: "time-first", divisor: "one-less" },
    unitsASecond: 200,
    bands: { lips: { top: 8, height: 96 }, speed: { top: 116, height: 64 }, loudness: { top: 192, height: 64 } },
    ticksAt: 276,
    labelsAt: 14,
    chartHeight: 284,
    overlay: { width: 600, height: 100, drawn: 200 }
});
