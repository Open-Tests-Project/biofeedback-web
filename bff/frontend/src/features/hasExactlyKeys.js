"use strict";

/**
 * Feature: whether a value is an object with the named parts and nothing
 * else. A list is not one, and neither is null. Pure.
 * The shared rules refuse a payload that lacks a part and one that holds
 * a part more: nothing is given a default and nothing is passed over.
 * @param {*} value - Anything a file of JSON can hold
 * @param {Array<string>} names - The parts, each once
 * @returns {boolean}
 */
module.exports = function hasExactlyKeysFeature(value, names) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }
    const found = Object.keys(value);
    return found.length === names.length && names.every(function (name) {
        return Object.hasOwn(value, name);
    });
};
