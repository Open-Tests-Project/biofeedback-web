"use strict";

const bytes = require("frontend/drivers/bytes");

// Job: the SHA-256 of some bytes.
module.exports = async function fingerprintBytesJob(read) {
    return bytes.sha256(read);
};
