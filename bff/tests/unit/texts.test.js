"use strict";

// The texts of the pages: every language says the same things, and every
// text a view or a feature of a page asks for is there.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");

const constants = require(path.resolve(process.cwd(), "constants"));

const locales = path.resolve(process.cwd(), "locales");
const pages = fs.readdirSync(path.resolve(process.cwd(), "frontend", "pages"));

function texts(language, name) {
    return JSON.parse(fs.readFileSync(path.resolve(locales, language, name + ".json"), "utf8"));
}

function places(text) {
    return (text.match(/\{[a-z_]+\}/g) || []).sort();
}

test("every language has the same files, keys and places to fill", function () {
    const first = constants.LANGUAGES[0];
    const files = fs.readdirSync(path.resolve(locales, first)).sort();
    assert.deepEqual(fs.readdirSync(locales).sort(), constants.LANGUAGES.slice().sort());
    for (const language of constants.LANGUAGES) {
        assert.deepEqual(fs.readdirSync(path.resolve(locales, language)).sort(), files, language);
        for (const file of files) {
            const name = file.replace(/\.json$/, "");
            const reference = texts(first, name);
            const own = texts(language, name);
            assert.deepEqual(Object.keys(own), Object.keys(reference), language + "/" + file);
            for (const key of Object.keys(own)) {
                assert.equal(typeof own[key], "string", key);
                assert.notEqual(own[key].trim(), "", language + ": " + key);
                assert.deepEqual(places(own[key]), places(reference[key]), language + ": " + key);
            }
        }
    }
});

test("every page has its texts, and a page's key is not also a key of all pages", function () {
    for (const language of constants.LANGUAGES) {
        const common = texts(language, "common");
        for (const page of pages) {
            for (const key of Object.keys(texts(language, page))) {
                assert.ok(!Object.hasOwn(common, key), key);
            }
        }
    }
});

test("every text a view asks for is there", function () {
    const common = texts(constants.LANGUAGES[0], "common");
    const layout = fs.readFileSync(path.resolve(process.cwd(), "views", "layout.handlebars"), "utf8");
    let asked = 0;
    for (const page of pages) {
        const known = Object.assign({}, common, texts(constants.LANGUAGES[0], page));
        const view = fs.readFileSync(path.resolve(process.cwd(), "views", page, "index.handlebars"), "utf8");
        for (const match of (layout + view).matchAll(/\{\{_t "([^"]+)"\}\}/g)) {
            assert.ok(Object.hasOwn(known, match[1]), page + ": " + match[1]);
            asked += 1;
        }
        // No text is written in a view itself: what is not a tag or a helper is white space.
        const bare = view.replace(/\{\{[^}]*\}\}/g, "").replace(/<[^>]*>/g, "").trim();
        assert.equal(bare, "", page);
    }
    assert.ok(asked > 5);
});

test("every text a page's features ask for is there, and every text of a page is asked for", function () {
    for (const page of pages) {
        const own = texts(constants.LANGUAGES[0], page);
        const prefix = Object.keys(own)[0].split("_")[0];
        for (const key of Object.keys(own)) {
            assert.ok(key.startsWith(prefix + "_"), page + ": " + key + " does not begin with " + prefix + "_");
        }
        const sources = [fs.readFileSync(path.resolve(process.cwd(), "views", page, "index.handlebars"), "utf8")];
        const features = path.resolve(process.cwd(), "frontend", "pages", page, "src", "features");
        for (const file of fs.readdirSync(features)) {
            const source = fs.readFileSync(path.resolve(features, file), "utf8");
            sources.push(source);
            // Every key written in a feature, whether it stands after
            // "textKey:" or in a list to choose from: the keys of a page
            // all begin with the page's own word.
            for (const match of source.matchAll(/"([a-z]+_[a-z0-9_]+)"/g)) {
                if (match[1].startsWith(prefix + "_")) {
                    assert.ok(Object.hasOwn(own, match[1]), file + ": " + match[1]);
                }
            }
        }
        for (const key of Object.keys(own)) {
            assert.ok(sources.join("\n").includes("\"" + key + "\""), "never asked for: " + key);
        }
    }
});

test("every text the features of all pages ask for is among the texts of all pages", function () {
    const common = texts(constants.LANGUAGES[0], "common");
    const features = path.resolve(process.cwd(), "frontend", "src", "features");
    let asked = 0;
    for (const file of fs.readdirSync(features)) {
        const source = fs.readFileSync(path.resolve(features, file), "utf8");
        for (const match of source.matchAll(/textKey: "([^"]+)"/g)) {
            assert.ok(Object.hasOwn(common, match[1]), file + ": " + match[1]);
            asked += 1;
        }
    }
    assert.ok(asked >= 4);
});
