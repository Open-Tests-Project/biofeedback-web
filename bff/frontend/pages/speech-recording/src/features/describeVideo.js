"use strict";

// Why no video was kept, as the page says it.
const FAILURES = {
    VIDEO_NOT_WRITTEN_HERE: "speech_video_not_here"
};

/**
 * Feature: what the page says of the videos of its recordings, and
 * whether one can be saved. Pure.
 * A megabyte is a million bytes here, as a Mac counts a file.
 * @param {Object} inputs
 * @param {boolean} inputs.running - Whether a video is being recorded now
 * @param {number} inputs.finishing - How many are being put together
 * @param {(string|null)} inputs.failure - Why the last one was not kept
 * @param {Array<Object>} inputs.videos - Each { number, bytes, saved }
 * @returns {{textKey: string, values: Object, canSave: boolean}}
 */
module.exports = function describeVideoFeature(inputs) {
    const waiting = inputs.videos.filter(function notSaved(video) {
        return !video.saved;
    });
    const canSave = waiting.length > 0 && !inputs.running && inputs.finishing === 0;
    if (inputs.running) {
        return { textKey: "speech_video_running", values: {}, canSave: canSave };
    }
    if (inputs.finishing > 0) {
        return { textKey: "speech_video_finishing", values: {}, canSave: canSave };
    }
    if (inputs.failure !== null) {
        const textKey = Object.hasOwn(FAILURES, inputs.failure) ? FAILURES[inputs.failure] : "speech_video_failed";
        return { textKey: textKey, values: {}, canSave: canSave };
    }
    if (waiting.length > 0) {
        return {
            textKey: "speech_video_waiting",
            values: { number: waiting[0].number, size: Math.round(waiting[0].bytes / 100000) / 10, count: waiting.length },
            canSave: canSave
        };
    }
    if (inputs.videos.length > 0) {
        return { textKey: "speech_video_saved", values: { count: inputs.videos.length }, canSave: canSave };
    }
    return { textKey: "speech_video_none", values: {}, canSave: canSave };
};
