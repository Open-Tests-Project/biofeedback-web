"use strict";

/**
 * Feature: the values of a text with their numbers written as the page's
 * language writes them (1,234.5 in English, 1.234,5 in Italian). Pure.
 * Numbers were rounded by whoever made them; here at most one decimal is
 * written, and a text is left as it is.
 * @param {Object} values - Name to number or text
 * @param {string} language
 * @returns {Object} Name to text
 */
module.exports = function formatValuesFeature(values, language) {
    const numbers = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
    const written = {};
    for (const name of Object.keys(values)) {
        written[name] = typeof values[name] === "number" ? numbers.format(values[name]) : String(values[name]);
    }
    return written;
};
