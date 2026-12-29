"use strict";

const intervalToMs = require("frontend/src/features/intervalToMs");

/**
 * Feature: what the last readable packet says, as the page shows it. Pure.
 * @param {(Object|null)} parsed - As parseHeartRatePacket gives it, with ok
 *   true; null before the first one
 * @returns {{heartRate: Object, contact: Object, intervals: Object}} Each
 *   { textKey, values }; "intervals" also has "list", the intervals in
 *   milliseconds for the page to write in its language
 */
module.exports = function describeLiveFeature(parsed) {

    if (parsed === null) {
        return {
            heartRate: { textKey: "sensor_unknown", values: {} },
            contact: { textKey: "sensor_unknown", values: {} },
            intervals: { textKey: "sensor_unknown", values: {}, list: [] }
        };
    }

    const contacts = {
        "detected": "sensor_contact_detected",
        "not-detected": "sensor_contact_not_detected",
        "not-supported": "sensor_contact_not_supported"
    };

    // To a tenth of a millisecond for the eye; the value as sent is in the log.
    const list = parsed.intervals.map(function shown(interval) {
        return Math.round(intervalToMs(interval) * 10) / 10;
    });

    return {
        heartRate: { textKey: "sensor_heart_rate_value", values: { value: parsed.heartRate } },
        contact: { textKey: contacts[parsed.contact], values: {} },
        intervals: list.length === 0 ?
            { textKey: "sensor_intervals_none", values: {}, list: [] } :
            { textKey: "sensor_intervals_value", values: {}, list: list }
    };
};
