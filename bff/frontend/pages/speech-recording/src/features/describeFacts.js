"use strict";

/**
 * Feature: what the page says about the camera, the microphone and the
 * face tracker it was given. Pure.
 * A browser may give another size or pace than the page asked for, and may
 * change the sound before a page hears it (it takes echo and noise out and
 * evens the loudness, for calls). The page asks for none of that; what the
 * browser says it does is shown, because a loudness that was evened is not
 * the voice's.
 * @param {Object} inputs
 * @param {(Object|null)} inputs.facts - As the media driver reads them; null
 *   while nothing is on
 * @param {(Object|null)} inputs.tracker - { loadMs }; null while none runs
 * @returns {{camera: Object, microphone: Object, processing: Object, tracker: Object}}
 *   Each { textKey, values }
 */
module.exports = function describeFactsFeature(inputs) {

    const unknown = { textKey: "speech_unknown", values: {} };
    const said = { camera: unknown, microphone: unknown, processing: unknown, tracker: unknown };

    if (inputs.facts !== null) {
        const video = inputs.facts.video;
        if (video.width !== null && video.height !== null && video.frameRate !== null) {
            said.camera = {
                textKey: "speech_camera_value",
                values: { width: video.width, height: video.height, rate: Math.round(video.frameRate * 10) / 10 }
            };
        }
        const audio = inputs.facts.audio;
        if (audio.sampleRate !== null) {
            said.microphone = { textKey: "speech_microphone_value", values: { rate: audio.sampleRate } };
        }
        const changes = [audio.echoCancellation, audio.noiseSuppression, audio.autoGainControl];
        if (changes.includes(true)) {
            said.processing = { textKey: "speech_processing_on", values: {} };
        } else if (!changes.includes(null)) {
            said.processing = { textKey: "speech_processing_off", values: {} };
        }
    }

    if (inputs.tracker !== null) {
        said.tracker = { textKey: "speech_tracker_value", values: { ms: Math.round(inputs.tracker.loadMs) } };
    }
    return said;
};
