"use strict";

module.exports = {
    // The names a request may always be made for: this computer.
    LOCAL_HOSTS: ["127.0.0.1", "localhost", "[::1]"],
    // The languages the pages are written in; the first is used when a
    // browser asks for none of them.
    LANGUAGES: ["en", "it"],
    // How long the API is waited for, in milliseconds.
    API_TIMEOUT_MS: 3000
};
