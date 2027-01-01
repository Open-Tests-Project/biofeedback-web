"use strict";

/**
 * Feature: what the camera and the microphone give now, as the page shows
 * it. Pure.
 * The sound is said in decibels under the loudest the microphone can give
 * (0): 20 times the logarithm of the window's root mean square. Silence
 * has no logarithm and is said in a word.
 * @param {Object} inputs
 * @param {(boolean|null)} inputs.face - Whether a face was found in the last
 *   picture; null before the first
 * @param {(number|null)} inputs.lipGap - As lipGap gives it
 * @param {(number|null)} inputs.rms - Of the last window of sound; null
 *   before the first
 * @returns {{face: Object, lips: Object, level: Object}} Each { textKey, values }
 */
module.exports = function describeLiveFeature(inputs) {

    const unknown = { textKey: "speech_unknown", values: {} };
    const said = { face: unknown, lips: unknown, level: unknown };

    if (inputs.face === true) {
        said.face = { textKey: "speech_face_seen", values: {} };
    } else if (inputs.face === false) {
        said.face = { textKey: "speech_face_not_seen", values: {} };
    }
    if (inputs.lipGap !== null) {
        said.lips = { textKey: "speech_lips_value", values: { value: Math.round(inputs.lipGap * 10) / 10 } };
    }
    if (inputs.rms !== null) {
        said.level = inputs.rms > 0 ?
            { textKey: "speech_level_value", values: { value: Math.round(20 * Math.log10(inputs.rms)) } } :
            { textKey: "speech_level_silent", values: {} };
    }
    return said;
};
