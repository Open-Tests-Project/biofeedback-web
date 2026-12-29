"use strict";

/**
 * Feature: what the sensor tells about itself, as the page shows it. Pure.
 * What the sensor does not say is shown as not told, never left empty.
 * @param {(Object|null)} facts - As the driver's readFacts gives them, or
 *   null before a sensor is connected
 * @returns {Object} Line name to { textKey, values }
 */
module.exports = function describeFactsFeature(facts) {

    function line(value) {
        return value === null || value === undefined || value === "" ?
            { textKey: "sensor_unknown", values: {} } :
            { textKey: "sensor_fact_value", values: { value: value } };
    }

    const known = facts === null ? {} : facts;
    return {
        name: line(known.name),
        manufacturer: line(known.manufacturer),
        model: line(known.model),
        firmware: line(known.firmware),
        battery: known.batteryPercent === null || known.batteryPercent === undefined ?
            { textKey: "sensor_unknown", values: {} } :
            { textKey: "sensor_battery_value", values: { value: known.batteryPercent } }
    };
};
