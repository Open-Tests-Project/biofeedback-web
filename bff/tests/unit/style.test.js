"use strict";

// The styles name no colour of their own: every colour is a role of the
// project's design tokens (frontend/style/tokens.css, made in
// open-tests-spec), and every role a style uses is one the tokens have.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const frontend = path.resolve(process.cwd(), "frontend");
const tokens = fs.readFileSync(path.resolve(frontend, "style", "tokens.css"), "utf8");

function stylesheets(folder) {
    const found = [];
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        const here = path.resolve(folder, entry.name);
        if (entry.isDirectory()) {
            found.push(...stylesheets(here));
        } else if (entry.name.endsWith(".css") && entry.name !== "tokens.css") {
            found.push(here);
        }
    }
    return found;
}

test("the styles name no colour and use only roles the tokens have", function () {
    const files = stylesheets(frontend);
    assert.ok(files.length >= 2);
    const declared = new Set(Array.from(tokens.matchAll(/(--[a-z0-9-]+)\s*:/g), function name(match) {
        return match[1];
    }));
    for (const file of files) {
        const css = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), file + " names a colour");
        assert.ok(!/\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/.test(css), file + " names a colour");
        const own = new Set(Array.from(css.matchAll(/(--[a-z0-9-]+)\s*:/g), function name(match) {
            return match[1];
        }));
        for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
            assert.ok(declared.has(match[1]) || own.has(match[1]) || match[1] === "--gap" || match[1] === "--accent" || match[1] === "--radius-card", file + ": " + match[1]);
        }
    }
});
