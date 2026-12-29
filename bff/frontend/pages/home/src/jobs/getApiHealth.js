"use strict";

const httpClient = require("frontend/drivers/http");

// Job: asks the server whether the API runs. One request, no judgement.
module.exports = async function getApiHealthJob() {
    return httpClient({ action: "getApiHealth", payload: {} });
};
