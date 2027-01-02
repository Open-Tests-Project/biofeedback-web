"use strict";

/**
 * Feature: how far along the drawing has to be moved for a place in it to
 * be seen. Pure.
 * A place that is already seen, away from the two edges by a tenth of
 * what is shown, leaves the drawing where it is. Otherwise the place is
 * put a third of the way along what is shown: a repetition lies to the
 * right of its start.
 * @param {Object} inputs
 * @param {number} inputs.place - How far from the left of the drawing
 * @param {number} inputs.from - How far the drawing is moved along now
 * @param {number} inputs.shown - How wide the part that is seen is
 * @returns {number} How far to move it along, never less than 0
 */
module.exports = function scrollToShowFeature(inputs) {
    const edge = inputs.shown / 10;
    if (inputs.place >= inputs.from + edge && inputs.place <= inputs.from + inputs.shown - edge) {
        return inputs.from;
    }
    return Math.max(0, inputs.place - inputs.shown / 3);
};
