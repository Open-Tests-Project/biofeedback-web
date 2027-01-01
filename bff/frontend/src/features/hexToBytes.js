"use strict";

/**
 * Feature: the bytes of a text written as a log and a session file write
 * them: two capital hexadecimal digits a byte, a space between bytes. The
 * other way round of bytesToHex.
 * @param {*} text
 * @returns {(Array<number>|null)} The bytes, or null for anything written another way
 */
module.exports = function hexToBytesFeature(text) {
    if (typeof text !== "string" || !/^([0-9A-F]{2}( [0-9A-F]{2})*)?$/.test(text)) {
        return null;
    }
    if (text === "") {
        return [];
    }
    return text.split(" ").map(function byte(pair) {
        return parseInt(pair, 16);
    });
};
