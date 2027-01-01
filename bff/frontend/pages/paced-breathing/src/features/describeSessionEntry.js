"use strict";

/**
 * Feature: what the page makes of the participant code and the session
 * number as they are typed before the start. With neither, the circle can
 * be followed and no session file is written. With both right, a session
 * file can be saved at the end. With one missing or wrong nothing is
 * started: nobody could say later whose session it was. The code is taken
 * without the spaces around it; a session number is a whole number from 1
 * to 1000, as the shared repository's session file asks.
 * @param {Object} inputs
 * @param {string} inputs.participant - As typed
 * @param {string} inputs.sessionNumber - As typed
 * @returns {Object} { state, textKey, values, canStart, entry } with entry null or { participant, sessionNumber }
 */
module.exports = function describeSessionEntryFeature(inputs) {
    const participant = inputs.participant.trim();
    const typedNumber = inputs.sessionNumber.trim();
    // Nothing but spaces of any kind is no code.
    const noCode = /^[\t\u200b\p{Zs}]*$/u.test(participant);

    if (noCode && typedNumber === "") {
        return { state: "waiting", textKey: "pacer_session_none", values: {}, canStart: true, entry: null };
    }
    if (noCode) {
        return { state: "error", textKey: "pacer_session_no_code", values: {}, canStart: false, entry: null };
    }
    const sessionNumber = /^[0-9]{1,4}$/.test(typedNumber) ? Number(typedNumber) : 0;
    if (sessionNumber < 1 || sessionNumber > 1000) {
        return { state: "error", textKey: "pacer_session_bad_number", values: {}, canStart: false, entry: null };
    }
    return {
        state: "ok",
        textKey: "pacer_session_ready",
        values: { participant: participant, number: sessionNumber },
        canStart: true,
        entry: { participant: participant, sessionNumber: sessionNumber }
    };
};
