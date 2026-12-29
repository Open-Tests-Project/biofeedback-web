"use strict";

const path = require("node:path");
const process = require("node:process");

const constants = require(path.resolve(process.cwd(), "constants"));

/**
 * Job: the language a page is given in.
 * What the address asks for ("?lang=it") comes first, then the languages
 * the browser lists, in its order of preference; a language is matched by
 * its first part ("it-CH" is Italian). When none is one of ours, the first
 * of ours.
 * @param {Object} inputs
 * @param {(string|undefined)} inputs.requestedLanguage - From the address
 * @param {(string|undefined)} inputs.acceptLanguage - The browser's header
 * @returns {string} One of constants.LANGUAGES
 */
module.exports = function pickPageLanguageJob(inputs) {

    function ours(tag) {
        const first = String(tag).trim().toLowerCase().split("-")[0];
        return constants.LANGUAGES.includes(first) ? first : null;
    }

    if (typeof inputs.requestedLanguage === "string" && ours(inputs.requestedLanguage) !== null) {
        return ours(inputs.requestedLanguage);
    }

    //=====================
    // "it-IT,it;q=0.9,en;q=0.8": each language may carry a weight from 0 to
    // 1 (1 when not written; 0 means "not this one"). A weight that is not
    // a number counts as 0.
    //======================
    const listed = String(inputs.acceptLanguage || "").split(",").map(function read(item, index) {
        const parts = item.split(";");
        const weight = parts.slice(1).map(function trim(part) {
            return part.trim();
        }).find(function isWeight(part) {
            return part.startsWith("q=");
        });
        const q = weight === undefined ? 1 : Number(weight.slice(2));
        return { language: ours(parts[0]), q: Number.isFinite(q) ? q : 0, index: index };
    }).filter(function wanted(item) {
        return item.language !== null && item.q > 0;
    }).sort(function byWeight(a, b) {
        return b.q - a.q || a.index - b.index;
    });

    return listed.length > 0 ? listed[0].language : constants.LANGUAGES[0];
};
