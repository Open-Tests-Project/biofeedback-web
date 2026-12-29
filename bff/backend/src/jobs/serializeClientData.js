"use strict";

/**
 * Job: what the server hands to the page's script, as text to put inside a
 * <script type="application/json"> element.
 * "<" is written as its escape, so that no text, whatever it holds, can
 * close the element and start markup of its own; the two line separators
 * that old JavaScript did not accept inside a string are escaped too.
 * @param {Object} data
 * @returns {string}
 */
module.exports = function serializeClientDataJob(data) {
    return JSON.stringify(data)
        .replace(/</g, "\\u003c")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
};
