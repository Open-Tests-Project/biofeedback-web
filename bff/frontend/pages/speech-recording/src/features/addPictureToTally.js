"use strict";

/**
 * Feature: counts one picture of a recording. Changes the tally it is
 * given.
 * The browser numbers the pictures it shows. A step of more than one from
 * the picture before says that pictures went by that the page was not
 * given, because it was busy or hidden: they are counted, since where one
 * is missing the record has a hole.
 * @param {Object} inputs
 * @param {Object} inputs.tally - As newTally gives it
 * @param {Object} inputs.picture - As the video driver tells of it
 * @param {boolean} inputs.face - Whether a face was found in it
 * @param {number} inputs.trackMs - How long finding it took
 * @returns {Object} The tally
 */
module.exports = function addPictureToTallyFeature(inputs) {
    const tally = inputs.tally;
    tally.pictures += 1;
    if (inputs.face !== true) {
        tally.withoutFace += 1;
    }
    if (inputs.picture.presented !== null) {
        if (tally.lastPresented !== null && inputs.picture.presented > tally.lastPresented + 1) {
            tally.notGiven += inputs.picture.presented - tally.lastPresented - 1;
        }
        tally.lastPresented = inputs.picture.presented;
    }
    tally.longestTrackMs = Math.max(tally.longestTrackMs, inputs.trackMs);
    tally.lastAt = Math.max(tally.lastAt, inputs.picture.at);
    return tally;
};
