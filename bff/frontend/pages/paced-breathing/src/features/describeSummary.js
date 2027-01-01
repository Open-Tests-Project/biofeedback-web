"use strict";

/**
 * Feature: what the page says once a session is over: of the session, and
 * of each part that was run, line by line. Pure. Each line is { textKey,
 * values }; a number is rounded here for the eye, to a tenth. A measure
 * there is none of is shown as not known, never as zero.
 *
 * The figures of a part are the outcomes of its block as the session file
 * holds them.
 *
 * @param {Object} inputs
 * @param {Object} inputs.read - As readBreathing gives it
 * @returns {{ended: Object, lost: Object, parts: Array<Object>}} Each part
 *   { number, title, ended, breaths, received, leftOut, sdnn, rmssd,
 *   pnn50, clock }, with breaths null in a rest, where none is shown
 */
module.exports = function describeSummaryFeature(inputs) {

    const unknown = { textKey: "pacer_unknown", values: {} };
    if (inputs.read.ok !== true) {
        return { ended: unknown, lost: unknown, parts: [] };
    }
    const data = inputs.read.data;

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
    function endedAs(reason) {
        return { textKey: reason === "finished" ? "pacer_ended_finished" : "pacer_ended_stopped", values: {} };
    }

    return {
        ended: endedAs(data.endedBy),
        lost: { textKey: "pacer_count_value", values: { value: data.connectionsLost } },
        parts: data.blocks.map(function said(block, place) {
            const outcomes = block.outcomes;
            const paced = block.kind === "paced";
            const part = {
                number: place + 1,
                title: { textKey: paced ? "pacer_block_paced_title" : "pacer_block_rest_title", values: { number: place + 1 } },
                ended: endedAs(block.ended),
                // How many breaths in were shown.
                breaths: !paced ? null : {
                    textKey: "pacer_count_value",
                    values: {
                        value: block.phases.filter(function isIn(phase) {
                            return phase.phase === "in";
                        }).length
                    }
                },
                // No beat received is a fact worth saying; what cannot be
                // said of no beat is how many were faults, and any measure.
                received: { textKey: "pacer_count_value", values: { value: outcomes.received } },
                leftOut: unknown,
                sdnn: unknown,
                rmssd: unknown,
                pnn50: unknown,
                // How long the beats add up to against the clock, whatever
                // the measures are: it is of the packets, not of the faults.
                clock: outcomes.clock.clockMs === null ? unknown : {
                    textKey: "pacer_clock_value",
                    values: { beats: seconds(outcomes.clock.beatsMs), clock: seconds(outcomes.clock.clockMs) }
                }
            };
            if (outcomes.received === 0) {
                return part;
            }
            part.leftOut = {
                textKey: "pacer_left_out_value",
                values: {
                    left: outcomes.leftOutCount,
                    received: outcomes.received,
                    percent: tenth(outcomes.leftOutCount / outcomes.received * 100)
                }
            };
            part.sdnn = line("pacer_ms_value", outcomes.measures.sdnnMs);
            part.rmssd = line("pacer_ms_value", outcomes.measures.rmssdMs);
            part.pnn50 = line("pacer_percent_value", outcomes.measures.pnn50);
            return part;
        })
    };
};
