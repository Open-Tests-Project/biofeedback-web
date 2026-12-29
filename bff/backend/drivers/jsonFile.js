"use strict";

const fs = require("node:fs");

//=====================
// Driver: a JSON file on the disk (the texts of a language, the list of
// what webpack built). A file that is not there is told apart from one that
// cannot be read: the first is often expected, the second never.
//======================
module.exports = {
    read: async function read(file) {
        let text;
        try {
            text = await fs.promises.readFile(file, "utf8");
        } catch (error) {
            if (error.code === "ENOENT") {
                return null;
            }
            throw error;
        }
        return JSON.parse(text);
    }
};
