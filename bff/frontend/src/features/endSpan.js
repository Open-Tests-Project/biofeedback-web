"use strict";

/**
 * Feature: ends the span that is being received. Pure: it changes the
 * spans it is given and gives them back.
 * A span is one connection as the beats against the clock see it
 * (addPacketToSpans). When the connection is lost the span ends, and the
 * next packet with a beat in it starts another: the time between two
 * connections is no part of the figure. A span that holds nothing yet is
 * not ended twice.
 * @param {Array<Array<Object>>} spans - The spans so far, the last one open
 * @returns {Array<Array<Object>>} The spans
 */
module.exports = function endSpanFeature(spans) {
    if (spans.length > 0 && spans[spans.length - 1].length > 0) {
        spans.push([]);
    }
    return spans;
};
