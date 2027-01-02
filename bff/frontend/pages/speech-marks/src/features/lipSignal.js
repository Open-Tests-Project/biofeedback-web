"use strict";

const measureLipOpening = require("frontend/src/features/measureLipOpening");

const NAMES = ["upper", "lower", "left", "right"];

/**
 * Feature: the opening of the lips over a recording: one sample for each
 * picture a face was found in, its time and its opening by the shared
 * rule (measureLipOpening). Pure: the recording is not changed.
 *
 * Which points of the face are taken and which of a picture's times is
 * its time are the caller's to say, and are written beside every result.
 * A picture without a face gives no sample, and neither does one the
 * rule refuses, one without the time asked for, or one whose time is not
 * later than that of the picture before: the recording has a gap there,
 * which the rule that cuts sees.
 *
 * @param {Object} inputs
 * @param {Object} inputs.recording - As parseLog gives it
 * @param {Object} inputs.signal - { upper, lower, left, right }: numbers of
 *   the tracker's points; depth: "left-out" or "counted"; time: the name
 *   of the picture's time, "captureTime" or "t"
 * @returns {Object} { ok: true, samples, withoutFace, notTaken }, each
 *   sample [time in ms, opening]; or { ok: false, reason: "points" } when
 *   the log does not hold the points asked for
 */
module.exports = function lipSignalFeature(inputs) {
    const recording = inputs.recording;
    const signal = inputs.signal;

    const places = {};
    for (const name of NAMES) {
        places[name] = Array.isArray(recording.points) ? recording.points.indexOf(signal[name]) : -1;
        if (places[name] === -1) {
            return { ok: false, reason: "points" };
        }
    }

    const samples = [];
    let withoutFace = 0;
    let notTaken = 0;
    let before = -Infinity;
    for (const picture of recording.pictures) {
        if (!Array.isArray(picture.points)) {
            withoutFace += 1;
            continue;
        }
        const time = picture[signal.time];
        const found = measureLipOpening({ depth: signal.depth }, {
            width: picture.width,
            height: picture.height,
            upper: picture.points[places.upper],
            lower: picture.points[places.lower],
            left: picture.points[places.left],
            right: picture.points[places.right]
        });
        if (!found.ok || typeof time !== "number" || !(time > before)) {
            notTaken += 1;
            continue;
        }
        samples.push([time, found.opening]);
        before = time;
    }
    return { ok: true, samples: samples, withoutFace: withoutFace, notTaken: notTaken };
};
