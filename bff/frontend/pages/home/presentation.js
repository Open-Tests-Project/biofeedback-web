"use strict";

const context = require("frontend/pages/home/context");
const elements = require("frontend/pages/home/elements_registry");
const translate = require("frontend/utils/i18n");
const checkApiService = require("frontend/pages/home/src/services/checkApi");
const checkBrowserService = require("frontend/pages/home/src/services/checkBrowser");
const describeApiStateFeature = require("frontend/pages/home/src/features/describeApiState");
const describeBrowserFeature = require("frontend/pages/home/src/features/describeBrowser");

//=====================
// The glue of the home page: it reads what the server handed over, asks the
// services, keeps their answers in the store and writes them on the page.
// It holds no rule of its own (the features decide what is said) and never
// catches: a service always answers with a result.
//======================

// One line of the page from its state. Text is written as text, never as
// markup.
function renderState(name, state) {
    const element = elements.get(name);
    if (element === null || state === null) {
        return;
    }
    element.textContent = translate(context.texts, state.textKey, state.values);
    element.dataset.state = state.state;
}

function render() {
    renderState("api_status", context.apiState);
    renderState("browser_status", context.browserState);
}

module.exports = {
    init: async function init() {

        const handed = JSON.parse(elements.get("client_data").textContent);
        context.language = handed.language;
        context.texts = handed.texts;

        //=====================
        // The two checks do not wait for each other: each line is written
        // as soon as its answer is there.
        //======================
        const api = checkApiService().then(function keepApi(result) {
            context.apiState = describeApiStateFeature(result);
            render();
        });
        const browser = checkBrowserService().then(function keepBrowser(result) {
            // A browser that cannot even be asked is one that cannot do it.
            const abilities = result.ok ? result.data : { isSecureContext: true, hasBluetooth: false, bluetoothAvailable: false };
            context.browserState = describeBrowserFeature(abilities);
            render();
        });
        await Promise.all([api, browser]);
    }
};
