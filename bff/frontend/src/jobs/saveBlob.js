"use strict";

const download = require("frontend/drivers/download");

// Job: hands bytes the page holds to the person as a file.
module.exports = function saveBlobJob(inputs) {
    return download.blob({ name: inputs.name, blob: inputs.blob });
};
