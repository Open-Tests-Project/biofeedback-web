"use strict";

/**
 * Feature: what the page says while the circle is shown. Pure.
 * The person is told one thing at a time: to breathe in or to breathe out,
 * and how long is left. No figure of the heart is shown here: showing one
 * would be feedback, and this page is the breathing without it.
 * @param {Object} inputs
 * @param {Object} inputs.at - As pacerAt gives it, not ended
 * @param {string} inputs.connectionState - The state of the strap's connection
 * @param {boolean} inputs.startedWithStrap - Whether a strap was connected
 *   when the breathing started
 * @returns {{word: Object, left: Object, notice: (Object|null)}} Each
 *   { textKey, values }; notice is null when there is nothing to say
 */
module.exports = function describePacerFeature(inputs) {

    // The time left, in whole seconds, counted down: 4:58 until the 58th
    // second is over.
    const seconds = Math.ceil(inputs.at.leftMs / 1000);
    const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

    return {
        word: { textKey: inputs.at.phase === "in" ? "pacer_word_in" : "pacer_word_out", values: {} },
        left: { textKey: "pacer_left_value", values: { time: time } },
        //=====================
        // A strap that was recording and is not any more: the person is
        // told, and told to go on, because the breathing is still worth
        // doing and the log will say what was lost.
        //======================
        notice: inputs.startedWithStrap === true && inputs.connectionState !== "connected" ?
            { textKey: "pacer_strap_lost_breathing", values: {} } :
            null
    };
};
