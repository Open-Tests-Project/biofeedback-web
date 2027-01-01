"use strict";

/**
 * Feature: what the page says while a session runs. Pure.
 * The person is told one thing at a time: to rest, to breathe in or to
 * breathe out, and how long is left of this part. No figure of the heart
 * is shown here: showing one would be feedback, and this page is the
 * breathing without it.
 * @param {Object} inputs
 * @param {Object} inputs.at - As blockAt gives it, not ended
 * @param {string} inputs.connectionState - The state of the strap's connection
 * @param {boolean} inputs.startedWithStrap - Whether a strap was connected
 *   when the session started
 * @returns {{word: Object, left: Object, part: (Object|null), hint: (Object|null), notice: (Object|null)}}
 *   Each { textKey, values }; part is null in a session of one part, hint
 *   when there is nothing to add to the word, notice when nothing is wrong
 */
module.exports = function describePacerFeature(inputs) {

    const at = inputs.at;
    const rest = at.kind !== "paced";

    // The time left, in whole seconds, counted down: 4:58 until the 58th
    // second is over.
    const seconds = Math.ceil(at.leftMs / 1000);
    const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

    let word = "pacer_word_rest";
    if (!rest) {
        word = at.pacer.phase === "in" ? "pacer_word_in" : "pacer_word_out";
    }

    return {
        word: { textKey: word, values: {} },
        left: { textKey: "pacer_left_value", values: { time: time } },
        part: at.count === 1 ? null : { textKey: "pacer_part_value", values: { number: at.number, count: at.count } },
        // In a rest there is nothing to follow, so the person is told what to do.
        hint: rest ? { textKey: "pacer_rest_hint", values: {} } : null,
        //=====================
        // A strap that was recording and is not any more: the person is
        // told, and told to go on, because the session is still worth
        // ending and the log will say what was lost.
        //======================
        notice: inputs.startedWithStrap === true && inputs.connectionState !== "connected" ?
            { textKey: "pacer_strap_lost_breathing", values: {} } :
            null
    };
};
