"use strict";

const browser = require("frontend/drivers/browser");

// Job: an id that no other session has, a UUID drawn by the browser.
module.exports = function makeIdJob() {
    return browser.newId();
};
