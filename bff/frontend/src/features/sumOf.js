"use strict";

/**
 * Feature: the sum of some numbers, with what each addition rounds away
 * kept and given back at the end (Neumaier's way). Pure.
 * A plain sum of a thousand numbers loses a few of its last digits, and
 * which ones depends on the order; the shared rules hold a result to a
 * thousand-millionth whatever the order was.
 * @param {Array<number>} values - The numbers
 * @returns {number} 0 for none
 */
module.exports = function sumOfFeature(values) {
    let sum = 0;
    let lost = 0;
    for (const value of values) {
        const next = sum + value;
        if (Math.abs(sum) >= Math.abs(value)) {
            lost += (sum - next) + value;
        } else {
            lost += (value - next) + sum;
        }
        sum = next;
    }
    return sum + lost;
};
