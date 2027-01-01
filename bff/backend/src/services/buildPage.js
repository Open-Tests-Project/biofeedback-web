"use strict";

const path = require("node:path");
const process = require("node:process");

const pickPageLanguageJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "pickPageLanguage"));
const readTextsJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "readTexts"));
const readPageAssetsJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "readPageAssets"));
const serializeClientDataJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "serializeClientData"));
const readAppVersionJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "readAppVersion"));
const readProtocolJob = require(path.resolve(process.cwd(), "backend", "src", "jobs", "readProtocol"));

/**
 * Service: everything a view needs to render one page: its language, its
 * texts, the addresses of its script and style, and what its script is
 * handed (the same texts, so that what the script writes later is in the
 * page's language).
 * @param {Object} inputs
 * @param {string} inputs.page - The page's folder name
 * @param {string} inputs.publicDir - The folder of the build, from the settings
 * @param {Object} inputs.links - The paths a view may link to, by name
 * @param {(string|undefined)} inputs.requestedLanguage - From the address
 * @param {(string|undefined)} inputs.acceptLanguage - The browser's header
 * @returns {Promise<{code: number, data?: Object, message?: string}>}
 */
module.exports = async function buildPageService(inputs) {
    try {
        const assets = await readPageAssetsJob({ publicDir: inputs.publicDir, page: inputs.page });
        if (assets === null) {
            return { code: 503, message: "The pages are not built yet. Run \"npm run build\" in the folder bff and load this page again." };
        }
        const language = pickPageLanguageJob({ requestedLanguage: inputs.requestedLanguage, acceptLanguage: inputs.acceptLanguage });
        const texts = await readTextsJob({ language: language, page: inputs.page });
        const appVersion = await readAppVersionJob();
        // The protocol file of a page that runs one, with the hash of its
        // bytes; null for a page that runs none.
        let protocol = null;
        if (inputs.protocol !== null) {
            protocol = await readProtocolJob({ id: inputs.protocol });
            if (protocol === null) {
                return { code: 500, message: "The protocol file of this page is missing." };
            }
        }
        return {
            code: 200,
            data: {
                language: language,
                texts: texts,
                assets: assets,
                links: inputs.links,
                clientData: serializeClientDataJob({ language: language, texts: texts, appVersion: appVersion, protocol: protocol })
            }
        };
    } catch (error) {
        console.error(JSON.stringify({ level: "error", event: "SERVICE_ERROR", service: "buildPage", message: String(error.message).slice(0, 500) }));
        return { code: 500, message: "The page could not be made." };
    }
};
