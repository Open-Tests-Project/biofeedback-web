"use strict";

/**
 * Feature: the moment of a recording's video, in seconds of the video's
 * own time, that a time on the log's clock is. Pure.
 * The video's time begins where the log's "video-started" line says, and
 * both run at the pace of the same computer. How near that is was tried
 * on a drawn picture only (within a hundredth of a second); on a camera
 * it is not measured yet, and a picture's "captureTime" is earlier than
 * the moment the picture reached the recorder by what the camera takes.
 * Near enough to see and hear a repetition; not a measure.
 * @param {number} ms - A time on the log's clock
 * @param {number} startedAt - The time of the "video-started" line
 * @returns {number} Never before the video's start
 */
module.exports = function videoTimeOfFeature(ms, startedAt) {
    return Math.max(0, (ms - startedAt) / 1000);
};
