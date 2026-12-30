"use strict";

/**
 * Feature: what the page says once the breathing is over, line by line.
 * Pure. Each line is { textKey, values }; a number is rounded here for the
 * eye, to a tenth. A measure there is none of is shown as not known, never
 * as zero.
 * @param {Object} inputs
 * @param {string} inputs.endedBy - "finished" or "stopped"
 * @param {number} inputs.breathsShown - How many breaths in were shown
 * @param {number} inputs.connectionsLost - How often the strap's connection
 *   was lost while the circle was shown
 * @param {Object} inputs.measured - As measureRuns gives it, of what the
 *   strap sent while the circle was shown
 * @param {Object} inputs.clock - As beatsAgainstClock gives it, of the
 *   same packets
 * @returns {Object} Line name to { textKey, values }
 */
module.exports = function describeSummaryFeature(inputs) {

    const measured = inputs.measured;
    const unknown = { textKey: "pacer_unknown", values: {} };

    function tenth(value) {
        return Math.round(value * 10) / 10;
    }
    function line(textKey, value) {
        return value === null ? unknown : { textKey: textKey, values: { value: tenth(value) } };
    }
    // A time counted in seconds, to a tenth of a second.
    function seconds(ms) {
        return Math.round(ms / 100) / 10;
    }

    const said = {
        ended: { textKey: inputs.endedBy === "finished" ? "pacer_ended_finished" : "pacer_ended_stopped", values: {} },
        breaths: { textKey: "pacer_count_value", values: { value: inputs.breathsShown } },
        lost: { textKey: "pacer_count_value", values: { value: inputs.connectionsLost } },
        // How long the beats add up to against the clock, whatever the
        // measures are: it is of the packets, not of the faults.
        clock: inputs.clock.clockMs === null ? unknown : {
            textKey: "pacer_clock_value",
            values: { beats: seconds(inputs.clock.beatsMs), clock: seconds(inputs.clock.clockMs) }
        },
        received: unknown,
        leftOut: unknown,
        sdnn: unknown,
        rmssd: unknown,
        pnn50: unknown
    };

    if (measured.ok !== true) {
        return said;
    }
    // No beat received is a fact worth saying; what cannot be said of no
    // beat is how many were faults, and any measure.
    said.received = { textKey: "pacer_count_value", values: { value: measured.received } };
    if (measured.received === 0) {
        return said;
    }
    said.leftOut = {
        textKey: "pacer_left_out_value",
        values: { left: measured.leftOutCount, received: measured.received, percent: tenth(measured.leftOutPercent) }
    };
    said.sdnn = line("pacer_ms_value", measured.measures.sdnnMs);
    said.rmssd = line("pacer_ms_value", measured.measures.rmssdMs);
    said.pnn50 = line("pacer_percent_value", measured.measures.pnn50);
    return said;
};
