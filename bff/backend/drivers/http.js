"use strict";

//=====================
// Driver: requests to another server (the API). The answer is given as it
// came, status and body; what it means is for the caller to say. A server
// that does not answer in time, or not in JSON, is an error thrown here and
// caught by the service.
//======================
module.exports = {
    getJson: async function getJson(inputs) {
        const response = await fetch(inputs.url, {
            method: "GET",
            headers: { accept: "application/json" },
            redirect: "error",
            signal: AbortSignal.timeout(inputs.timeoutMs)
        });
        return { status: response.status, body: await response.json() };
    }
};
