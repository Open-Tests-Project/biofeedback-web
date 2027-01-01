"use strict";

const bytes = require("frontend/drivers/bytes");

// Job: a file of this server as bytes.
module.exports = async function readBytesJob(address) {
    return bytes.read(address);
};
