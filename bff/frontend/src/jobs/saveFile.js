"use strict";

const download = require("frontend/drivers/download");

// Job: hands a text to the person as a file.
module.exports = function saveFileJob(inputs) {
    return download.text({ name: inputs.name, text: inputs.text, type: inputs.type });
};
