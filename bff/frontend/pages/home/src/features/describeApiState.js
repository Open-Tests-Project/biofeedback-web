"use strict";

/**
 * Feature: what the page says about the API, from the result of the check.
 * Pure: no request, no element, no store.
 * @param {Object} result - { ok: true, data } or { ok: false, message }
 * @returns {{state: string, textKey: string, values: Object}}
 */
module.exports = function describeApiStateFeature(result) {

    if (result.ok === true) {
        if (result.data === null || typeof result.data !== "object" || typeof result.data.version !== "string") {
            return { state: "error", textKey: "home_api_not_understood", values: {} };
        }
        return { state: "ok", textKey: "home_api_running", values: { version: result.data.version } };
    }

    //=====================
    // Two failures have a sentence of their own, since the person can do
    // something about each: the API is not running, or the server of this
    // very page is gone. Every other one is "not as expected".
    //======================
    if (result.message === "API_NOT_REACHED") {
        return { state: "error", textKey: "home_api_not_reached", values: {} };
    }
    if (result.message === "SERVER_NOT_REACHED") {
        return { state: "error", textKey: "home_server_not_reached", values: {} };
    }
    return { state: "error", textKey: "home_api_not_understood", values: {} };
};
