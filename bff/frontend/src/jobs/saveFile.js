"use strict";

const downloadText = require("frontend/drivers/download");

// Job: hands a text to the person as a file.
module.exports = function saveFileJob(inputs) {
    return downloadText({ name: inputs.name, text: inputs.text, type: inputs.type });
};
