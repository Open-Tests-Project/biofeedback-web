"use strict";

const path = require("node:path");
const process = require("node:process");

const jsonFile = require(path.resolve(process.cwd(), "backend", "drivers", "jsonFile"));
const { PATHS } = require(path.resolve(process.cwd(), "backend", "constants"));

/**
 * Job: the addresses of the script and the style of a page, as webpack
 * named them (each name holds a mark of the file's content; manifest.json
 * says which name a page's files have now).
 * @param {Object} inputs
 * @param {string} inputs.publicDir - The folder of the build
 * @param {string} inputs.page - The page's folder name
 * @returns {Promise<({script: string, style: string}|null)>} null when the
 *   pages were not built
 */
module.exports = async function readPageAssetsJob(inputs) {
    const manifest = await jsonFile.read(path.resolve(inputs.publicDir, "manifest.json"));
    if (manifest === null) {
        return null;
    }
    const script = manifest[inputs.page + ".js"];
    const style = manifest[inputs.page + ".css"];
    if (typeof script !== "string" || typeof style !== "string") {
        return null;
    }
    return { script: PATHS.PUBLIC + script, style: PATHS.PUBLIC + style };
};
