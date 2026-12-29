"use strict";

//=====================
// Driver: a request for an action to the server of the pages. Everything a
// page asks goes through POST /api/action/<action>, with what the action
// needs under "payload". The answer is the server's envelope, also when the
// server refused; an answer that is not JSON, or no answer, is thrown.
//======================
module.exports = async function httpClient(inputs) {
    const response = await fetch("/api/action/" + encodeURIComponent(inputs.action), {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ payload: inputs.payload }),
        credentials: "same-origin",
        cache: "no-store"
    });
    return response.json();
};
