"use strict";

/**
 * Feature: the phrase as the log keeps it, from what was typed. Pure.
 * The spaces around it are not part of it. A recording is of a phrase
 * that is written down: with none typed, or one of more than 200
 * characters, nothing is started.
 * @param {string} typed
 * @returns {{ok: boolean, phrase: (string|null)}}
 */
module.exports = function readPhraseFeature(typed) {
    const phrase = String(typed).trim();
    if (phrase === "" || phrase.length > 200) {
        return { ok: false, phrase: null };
    }
    return { ok: true, phrase: phrase };
};
