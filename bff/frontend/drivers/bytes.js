"use strict";

//=====================
// Driver: a file of this server as bytes, and the mark that tells one run
// of bytes from every other (SHA-256).
//======================
module.exports = {

    // The bytes at an address. Throws when the server does not give them.
    read: async function read(address) {
        const response = await fetch(address);
        if (!response.ok) {
            throw new Error("The file was not given: " + response.status);
        }
        return new Uint8Array(await response.arrayBuffer());
    },

    // The SHA-256 of some bytes, in small hexadecimal letters.
    sha256: async function sha256(bytes) {
        const mark = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        return Array.from(mark, function pair(byte) {
            return byte.toString(16).padStart(2, "0");
        }).join("");
    }
};
