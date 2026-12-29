"use strict";

/**
 * Feature: bytes as they are written in a log and in the shared cases:
 * two capital hexadecimal digits a byte, a space between bytes.
 * @param {(Uint8Array|Array<number>)} bytes
 * @returns {string}
 */
module.exports = function bytesToHexFeature(bytes) {
    return Array.from(bytes, function pair(byte) {
        return byte.toString(16).toUpperCase().padStart(2, "0");
    }).join(" ");
};
