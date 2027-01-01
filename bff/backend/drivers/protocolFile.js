"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

//=====================
// Driver: a protocol file as it is on the disk: its text, and the SHA-256
// of its bytes, which every session run from it carries. The hash is taken
// of the bytes that were read, before anything is made of them.
//======================
module.exports = {
    read: async function read(file) {
        let bytes;
        try {
            bytes = await fs.promises.readFile(file);
        } catch (error) {
            if (error.code === "ENOENT") {
                return null;
            }
            throw error;
        }
        return {
            text: bytes.toString("utf8"),
            sha256: crypto.createHash("sha256").update(bytes).digest("hex")
        };
    }
};
