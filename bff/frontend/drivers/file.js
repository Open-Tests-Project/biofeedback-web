"use strict";

//=====================
// Driver: a file the person chose, read in the browser: its name, its
// bytes as they are, and the bytes as text. Nothing is sent anywhere.
//======================
module.exports = {
    // The bytes alone, for a file that is no text.
    readBytes: async function readBytes(file) {
        return { name: file.name, bytes: await file.arrayBuffer() };
    },
    read: async function read(file) {
        const bytes = await file.arrayBuffer();
        return { name: file.name, bytes: bytes, text: new TextDecoder("utf-8").decode(bytes) };
    }
};
