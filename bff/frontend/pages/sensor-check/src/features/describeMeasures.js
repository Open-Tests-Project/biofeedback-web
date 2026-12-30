"use strict";

/**
 * Feature: the measures of what a sensor sent as the page shows them, line
 * by line. Pure. Each line is { textKey, values }; a number is rounded
 * here for the eye, to a tenth, and written in the page's language by the
 * page. A measure there is none of is shown as not known, never as zero.
 * @param {Object} inputs
 * @param {Object} inputs.measured - As measureRuns gives it
 * @param {number} inputs.share - The share the faults were marked with, in percent
 * @returns {Object} Line name to { textKey, values }
 */
module.exports = function describeMeasuresFeature(inputs) {

    const measured = inputs.measured;
    const unknown = { textKey: "sensor_unknown", values: {} };
    const note = { textKey: "sensor_measures_note", values: { share: inputs.share } };

    function tenth(value) {
        return Math.round(value * 10) / 10;
    }
    function line(textKey, value) {
        return value === null ? unknown : { textKey: textKey, values: { value: tenth(value) } };
    }

    if (measured.ok !== true || measured.received === 0) {
        return { marked: unknown, sdnn: unknown, rmssd: unknown, pnn50: unknown, from: unknown, note: note };
    }

    return {
        marked: {
            textKey: "sensor_marked_value",
            values: { marked: measured.markedCount, received: measured.received, percent: tenth(measured.markedPercent) }
        },
        sdnn: line("sensor_ms_value", measured.measures.sdnnMs),
        rmssd: line("sensor_ms_value", measured.measures.rmssdMs),
        pnn50: line("sensor_percent_value", measured.measures.pnn50),
        from: {
            textKey: "sensor_measured_from_value",
            values: {
                intervals: measured.measures.intervals,
                differences: measured.measures.differences,
                runs: measured.measures.runs
            }
        },
        note: note
    };
};
