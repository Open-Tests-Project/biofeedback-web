"use strict";

/**
 * Feature: where the pacer is at a moment of the breathing. Pure.
 *
 * A breath is a time breathing in and a time breathing out, one after the
 * other with nothing between them, and the breaths follow one another until
 * the whole time is over. The circle grows while breathing in and shrinks
 * while breathing out, at a steady speed: its width goes with the time, in
 * a straight line, from its smallest to its full width and back. No easing
 * is put on it, so that the times written in the log say exactly what was
 * shown.
 *
 * Nothing is given a default: a time that is missing is refused.
 *
 * @param {Object} inputs
 * @param {number} inputs.elapsedMs - Since the breathing started, in milliseconds
 * @param {number} inputs.inMs - The time breathing in, a whole number of milliseconds
 * @param {number} inputs.outMs - The time breathing out, a whole number of milliseconds
 * @param {number} inputs.totalMs - The whole time, a whole number of milliseconds
 * @param {number} inputs.smallestScale - The circle's width at its smallest,
 *   as a part of its full width: 0 or more and less than 1
 * @returns {Object} { ok: true, ended: false, breath, phase, part, scale, leftMs }
 *   with breath counted from 1, phase "in" or "out", part how far the phase
 *   has gone (from 0 to 1) and scale the circle's width as a part of its
 *   full width; { ok: true, ended: true, ... } with breath and phase null
 *   once the whole time is over; or { ok: false, reason } with the name of
 *   the value that is not right
 */
module.exports = function pacerAtFeature(inputs) {

    for (const name of ["inMs", "outMs", "totalMs"]) {
        if (!Number.isInteger(inputs[name]) || inputs[name] < 1) {
            return { ok: false, reason: name };
        }
    }
    if (typeof inputs.smallestScale !== "number" || !(inputs.smallestScale >= 0 && inputs.smallestScale < 1)) {
        return { ok: false, reason: "smallestScale" };
    }
    if (typeof inputs.elapsedMs !== "number" || !(inputs.elapsedMs >= 0)) {
        return { ok: false, reason: "elapsedMs" };
    }

    if (inputs.elapsedMs >= inputs.totalMs) {
        return { ok: true, ended: true, breath: null, phase: null, part: 0, scale: inputs.smallestScale, leftMs: 0 };
    }

    const breathMs = inputs.inMs + inputs.outMs;
    const into = inputs.elapsedMs % breathMs;
    const isIn = into < inputs.inMs;
    const part = isIn ? into / inputs.inMs : (into - inputs.inMs) / inputs.outMs;
    // How wide the circle is, from 0 (smallest) to 1 (full).
    const size = isIn ? part : 1 - part;

    return {
        ok: true,
        ended: false,
        breath: Math.floor(inputs.elapsedMs / breathMs) + 1,
        phase: isIn ? "in" : "out",
        part: part,
        scale: inputs.smallestScale + (1 - inputs.smallestScale) * size,
        leftMs: inputs.totalMs - inputs.elapsedMs
    };
};
