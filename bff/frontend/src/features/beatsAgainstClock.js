"use strict";

const intervalToMs = require("frontend/src/features/intervalToMs");

/**
 * Feature: the beats against the clock, the figure of the shared
 * repository (docs/biofeedback-spec.md, "The beats against the clock").
 * Pure: no span is changed.
 * No rule looks for a packet that was lost while the connection held.
 * This figure is kept instead: how long the intervals add up to, against
 * how long the clock says it was. In every connection the clock runs from
 * the first packet that holds an interval to the last, and the beats are
 * the intervals of all those packets but the first, whose beats ended
 * before it came. The connections are added up. A connection with fewer
 * than two such packets has no figure, and a recording in which none has
 * one has none: null, never zero.
 * With nothing lost the two differ by a second or so, and one lost packet
 * cannot be seen in them; many can.
 * @param {Array<Array<Object>>} spans - As addPacketToSpans fills them
 * @returns {Object} { clockMs, beatsMs }, both null when there is no figure
 */
module.exports = function beatsAgainstClockFeature(spans) {

    let counted = 0;
    let clockMs = 0;
    let units = 0;
    for (const span of spans) {
        if (span.length < 2) {
            continue;
        }
        counted += 1;
        clockMs += span[span.length - 1].at - span[0].at;
        for (let place = 1; place < span.length; place += 1) {
            units += span[place].units;
        }
    }

    if (counted === 0) {
        return { clockMs: null, beatsMs: null };
    }
    // The units are added up as sent and turned into milliseconds once.
    return { clockMs: clockMs, beatsMs: intervalToMs(units) };
};
