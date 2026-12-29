"use strict";

/**
 * The elements of one page by name. Every look-up of an element goes
 * through a registry: the selectors are in the page's selectors.json, which
 * the browser tests read too, so a change of the markup is made in one
 * place.
 * @param {Map<string, string>} selectors - Name to CSS selector
 * @param {Object} [root] - Where to look; the document when not given
 * @returns {{get: Function, getAll: Function, invalidate: Function}}
 */
module.exports = function elementsRegistryFactory(selectors, root) {

    const found = new Map();
    const foundAll = new Map();

    function selectorOf(name) {
        if (!selectors.has(name)) {
            throw new Error("[ElementsRegistry] Unknown element: \"" + name + "\"");
        }
        return selectors.get(name);
    }

    function place() {
        return root || document;
    }

    return {
        //=====================
        // The first element of the name, or null when it is not in the
        // page. Kept after the first look; { fresh: true } looks again,
        // for when the page has changed since.
        //======================
        get: function get(name, options) {
            const selector = selectorOf(name);
            if (!found.has(name) || (options && options.fresh === true)) {
                found.set(name, place().querySelector(selector));
            }
            return found.get(name);
        },
        // Every element of the name, as a plain array.
        getAll: function getAll(name, options) {
            const selector = selectorOf(name);
            if (!foundAll.has(name) || (options && options.fresh === true)) {
                foundAll.set(name, Array.from(place().querySelectorAll(selector)));
            }
            return foundAll.get(name);
        },
        // Forgets what was found for one name, or for all. Called by the code
        // that changes the page, not by the code that reads it.
        invalidate: function invalidate(name) {
            if (name === undefined) {
                found.clear();
                foundAll.clear();
                return;
            }
            selectorOf(name);
            found.delete(name);
            foundAll.delete(name);
        }
    };
};
