"use strict";

/**
 * Feature: the marks of one recording as a text to save: what the marks
 * are, which recording they belong to, what was measured from them and
 * with which settings, so that the same number can be worked out again
 * from the recording and this file. Pure.
 *
 * It holds the phrase and times. It holds no point of the face, no
 * picture and no sound. The recording is named by its file's name and by
 * the SHA-256 of its bytes, and so is its video where the log names one,
 * with whether the video was open in the page when the marks were saved:
 * marks put by eye and ear and marks put from the lines alone are not
 * the same work. Times are milliseconds on the recording file's own
 * clock.
 * Each mark says what the page proposed for it, or null where a person
 * added it, and what it gave: a mark that differs from its proposal was
 * moved by a person.
 *
 * @param {Object} inputs
 * @param {string} inputs.savedAt - When the file is made, ISO 8601
 * @param {string} inputs.appVersion - The version of the pages
 * @param {Object} inputs.file - { name, sha256 } of the recording's file
 * @param {string} inputs.openedAt - The recording file's own "openedAt"
 * @param {Object} inputs.recording - As parseLog gives it
 * @param {Object} inputs.signal - As lipSignal takes it
 * @param {Object} inputs.cut - The settings of the rule that cuts
 * @param {Object} inputs.index - The settings of the index
 * @param {Array<Object>} inputs.marks - Each { startMs, endMs, proposed }
 * @param {Object} inputs.measured - As measureMarks gives it
 * @param {boolean} inputs.videoOpen - Whether the recording's video was open
 * @returns {string}
 */
module.exports = function buildMarksFileFeature(inputs) {
    const index = inputs.measured.index;
    const video = inputs.recording.video;
    return JSON.stringify({
        format: "open-tests/biofeedback-speech-marks",
        formatVersion: 1,
        savedAt: inputs.savedAt,
        appVersion: inputs.appVersion,
        recording: {
            file: inputs.file.name,
            sha256: inputs.file.sha256,
            openedAt: inputs.openedAt,
            number: inputs.recording.number,
            phrase: inputs.recording.phrase,
            startedAtMs: inputs.recording.startedAt,
            endedAtMs: inputs.recording.endedAt,
            video: video === null ? null : { file: video.file, sha256: video.sha256, startedAtMs: video.startedAt, open: inputs.videoOpen }
        },
        signal: inputs.signal,
        cut: inputs.cut,
        index: inputs.index,
        marks: inputs.marks.map(function written(mark, place) {
            const given = inputs.measured.repetitions[place];
            return {
                startMs: mark.startMs,
                endMs: mark.endMs,
                proposed: mark.proposed,
                gives: given.ok ? { durationMs: given.durationMs, samples: given.samples } : null,
                refused: given.ok ? null : given.reason
            };
        }),
        result: {
            index: index.ok ? index.index : null,
            records: index.ok ? index.records : 0,
            deviations: index.ok ? index.deviations : null,
            refused: index.ok ? null : index.reason
        }
    }, null, 1) + "\n";
};
