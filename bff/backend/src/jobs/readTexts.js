"use strict";

const path = require("node:path");
const process = require("node:process");

const jsonFile = require(path.resolve(process.cwd(), "backend", "drivers", "jsonFile"));

/**
 * Job: the texts of one page in one language: those every page has
 * (common.json), then the page's own, which win where both have a key.
 * @param {Object} inputs
 * @param {string} inputs.language - One of constants.LANGUAGES
 * @param {string} inputs.page - The page's folder name
 * @returns {Promise<Object>} Key to text
 */
module.exports = async function readTextsJob(inputs) {
    const folder = path.resolve(process.cwd(), "locales", inputs.language);
    const common = await jsonFile.read(path.resolve(folder, "common.json"));
    const own = await jsonFile.read(path.resolve(folder, inputs.page + ".json"));
    if (common === null || own === null) {
        throw new Error("The texts of the page '" + inputs.page + "' in '" + inputs.language + "' are missing");
    }
    return Object.assign({}, common, own);
};
