"use strict";

/**
 * Feature: the count of the last recording, as the page shows it. Pure.
 * @param {(Object|null)} tally - As newTally gives it; null before the
 *   first recording
 * @returns {{duration: Object, pictures: Object, withoutFace: Object,
 *   notGiven: Object, track: Object, windows: Object}} Each { textKey, values }
 */
module.exports = function describeTallyFeature(tally) {
    if (tally === null) {
        const unknown = { textKey: "speech_unknown", values: {} };
        return { duration: unknown, pictures: unknown, withoutFace: unknown, notGiven: unknown, track: unknown, windows: unknown };
    }
    function count(value) {
        return { textKey: "speech_count_value", values: { value: value } };
    }
    return {
        duration: { textKey: "speech_seconds_value", values: { value: Math.round((tally.lastAt - tally.startedAt) / 100) / 10 } },
        pictures: count(tally.pictures),
        withoutFace: count(tally.withoutFace),
        notGiven: count(tally.notGiven),
        track: { textKey: "speech_ms_value", values: { value: Math.round(tally.longestTrackMs) } },
        windows: count(tally.windows)
    };
};
