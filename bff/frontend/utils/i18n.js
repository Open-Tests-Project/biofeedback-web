"use strict";

/**
 * The text of a key in the page's language, with its places filled:
 * "Runs, version {version}" with { version: "0.1.0" }. A key with no text
 * gives the key between brackets, as the server's helper does.
 * @param {Object} texts - Key to text, as the server handed them
 * @param {string} key
 * @param {Object} [values] - What to put in the places
 * @returns {string}
 */
module.exports = function translate(texts, key, values) {
    if (!Object.hasOwn(texts, key)) {
        return "[" + key + "]";
    }
    return String(texts[key]).replace(/\{([a-z_]+)\}/g, function fill(place, name) {
        return values && Object.hasOwn(values, name) ? String(values[name]) : place;
    });
};
