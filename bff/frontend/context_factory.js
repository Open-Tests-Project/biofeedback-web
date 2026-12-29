"use strict";

/**
 * The store of one page: what the page knows now, in one place.
 * Its keys are the ones it is made with. Writing a key that was not
 * declared throws, and so does removing one: a misspelt key must not make a
 * second value that nothing reads.
 * @param {Object} declared - Every key of the page with its first value
 * @returns {Object} The store
 */
module.exports = function contextFactory(declared) {

    const values = Object.assign({}, declared);

    return new Proxy(values, {
        get: function get(target, key) {
            if (typeof key === "string" && !Object.hasOwn(target, key)) {
                throw new Error("[Context] Unknown key: \"" + key + "\"");
            }
            return target[key];
        },
        set: function set(target, key, value) {
            if (!Object.hasOwn(target, key)) {
                throw new Error("[Context] Unknown key: \"" + String(key) + "\"");
            }
            target[key] = value;
            return true;
        },
        deleteProperty: function deleteProperty(target, key) {
            throw new Error("[Context] A key is not removed: \"" + String(key) + "\"");
        },
        defineProperty: function defineProperty(target, key) {
            throw new Error("[Context] A key is not added: \"" + String(key) + "\"");
        }
    });
};
