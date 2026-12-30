"use strict";

/**
 * Feature: ends the run of intervals that is being received. Pure: it
 * changes the runs it is given and gives them back.
 * A run is the intervals of beats that followed one another with none left
 * out. Where the page cannot know that they did (the connection was lost,
 * a packet could not be read), the run ends, and the next interval starts
 * another. A run that holds nothing yet is not ended twice.
 * @param {Array<Array<number>>} runs - The runs so far, the last one open
 * @returns {Array<Array<number>>} The runs
 */
module.exports = function endRunFeature(runs) {
    if (runs.length > 0 && runs[runs.length - 1].length > 0) {
        runs.push([]);
    }
    return runs;
};
