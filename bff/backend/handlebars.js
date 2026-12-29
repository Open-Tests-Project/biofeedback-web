"use strict";

const handlebars = require("handlebars");

/**
 * The Handlebars the views are rendered with, with the project's helpers.
 * An own instance, so that nothing is added to the one every other user of
 * the package shares.
 * @returns {Object} A Handlebars environment
 */
module.exports = function handlebarsFactory() {

    const instance = handlebars.create();

    //=====================
    // {{_t "key"}}: the text of the key in the page's language. The texts
    // come with the page (the service puts them under "texts"). A key with
    // no text gives the key itself between brackets, so that a missing text
    // is seen on the page and found by the tests, and never an empty place.
    //======================
    instance.registerHelper("_t", function translate(key, options) {
        const texts = options.data.root.texts || {};
        return Object.hasOwn(texts, key) ? texts[key] : "[" + key + "]";
    });

    return instance;
};
