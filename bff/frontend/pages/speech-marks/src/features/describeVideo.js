"use strict";

// Why a video was not opened or not played, as the page says it.
const FAILURES = {
    VIDEO_OF_ANOTHER: "marks_video_other",
    VIDEO_NOT_PLAYED: "marks_video_not_played"
};

/**
 * Feature: what the page says of the video of the recording shown, and
 * whether one can be chosen and played. Pure.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.recording - The recording shown, as
 *   parseLog gives it, or null while no log is open
 * @param {(string|null)} inputs.name - The name of the video that is open
 * @param {(string|null)} inputs.failure - Why the last file chosen was
 *   not opened, or why the open one was not played
 * @returns {{textKey: string, values: Object, state: string,
 *   canChoose: boolean, canPlay: boolean}} state: waiting, ok or error
 */
module.exports = function describeVideoFeature(inputs) {
    if (inputs.recording === null) {
        return { textKey: "marks_video_no_log", values: {}, state: "waiting", canChoose: false, canPlay: false };
    }
    if (inputs.recording.video === null) {
        return { textKey: "marks_video_not_kept", values: {}, state: "waiting", canChoose: false, canPlay: false };
    }
    const canPlay = inputs.name !== null;
    if (inputs.failure !== null) {
        const textKey = Object.hasOwn(FAILURES, inputs.failure) ? FAILURES[inputs.failure] : "marks_video_not_read";
        return { textKey: textKey, values: {}, state: "error", canChoose: true, canPlay: canPlay };
    }
    if (canPlay) {
        return { textKey: "marks_video_open", values: { name: inputs.name }, state: "ok", canChoose: true, canPlay: true };
    }
    if (inputs.recording.video.file === null) {
        return { textKey: "marks_video_unnamed", values: {}, state: "waiting", canChoose: true, canPlay: false };
    }
    return { textKey: "marks_video_none", values: { file: inputs.recording.video.file }, state: "waiting", canChoose: true, canPlay: false };
};
