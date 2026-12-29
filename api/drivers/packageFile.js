"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

//=====================
// Driver: the package.json of the API, read from the disk. Drivers are the
// only files that touch what is outside the program (the disk, the network,
// a database), so that everything above them can be read without asking
// what it reaches.
//======================
module.exports = {
    read: async function read() {
        const text = await fs.promises.readFile(path.resolve(process.cwd(), "package.json"), "utf8");
        return JSON.parse(text);
    }
};
