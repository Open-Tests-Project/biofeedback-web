"use strict";

/**
 * Feature: whether the pacer is in another phase than the one last shown.
 * Pure.
 * The log holds the moment each breath in and each breath out was first
 * shown. A phase that was never shown (the page was hidden while it went
 * by, and a hidden page draws nothing) is not in the log: the log says
 * what the person could see, not what was meant.
 * @param {({breath: number, phase: string}|null)} shown - The phase last
 *   shown, or null when none was yet
 * @param {{breath: number, phase: string}} at - Where the pacer is now
 * @returns {boolean}
 */
module.exports = function isNewPhaseFeature(shown, at) {
    return shown === null || shown.breath !== at.breath || shown.phase !== at.phase;
};
