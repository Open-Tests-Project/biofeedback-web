"use strict";

/**
 * Feature: where the moving line of the video stands on the log's clock,
 * and whether the video, played for one repetition, has reached that
 * repetition's end. Pure.
 * @param {Object} inputs
 * @param {number} inputs.seconds - The video's own time, now
 * @param {number} inputs.startedAt - The time of the "video-started" line
 * @param {(number|null)} inputs.untilMs - Where to stop, on the log's
 *   clock, or null when the video is played with its own controls
 * @returns {{atMs: number, ended: boolean}}
 */
module.exports = function describePlayingFeature(inputs) {
    const atMs = inputs.startedAt + inputs.seconds * 1000;
    return { atMs: atMs, ended: inputs.untilMs !== null && atMs >= inputs.untilMs };
};
