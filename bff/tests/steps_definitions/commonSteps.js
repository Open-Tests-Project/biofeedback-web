"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");
const { Given, When, Then } = require("@cucumber/cucumber");

const translate = require(path.resolve(process.cwd(), "frontend", "utils", "i18n"));
const apiPackage = require(path.resolve(process.cwd(), "..", "api", "package.json"));

//=====================
// The steps name an element by its key in the page's selectors.json, the
// same file the page's script reads, and a text by its key in the page's
// texts: a change of the markup or of a wording is made in one place and
// the features follow.
//======================
function selectorOf(pageName, key) {
    const selectors = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "frontend", "pages", pageName, "selectors.json"), "utf8"));
    assert.ok(Object.hasOwn(selectors, key), "selectors.json of '" + pageName + "' has no '" + key + "'");
    return selectors[key];
}

function textOf(pageName, language, key) {
    const folder = path.resolve(process.cwd(), "locales", language);
    const texts = Object.assign(
        {},
        JSON.parse(fs.readFileSync(path.resolve(folder, "common.json"), "utf8")),
        JSON.parse(fs.readFileSync(path.resolve(folder, pageName + ".json"), "utf8"))
    );
    assert.ok(Object.hasOwn(texts, key), "the texts of '" + pageName + "' have no '" + key + "'");
    return translate(texts, key, { version: apiPackage.version });
}

Given("the API runs", function apiRuns() {
    this.pagesUrl = this.urlOf("apiRuns");
});

Given("the API does not run", function apiDoesNotRun() {
    this.pagesUrl = this.urlOf("apiDoesNotRun");
});

Given("my browser asks for pages in {string}", async function browserLanguage(language) {
    await this.page.setExtraHTTPHeaders({ "accept-language": language });
});

When("I open the home page", async function openHome() {
    this.pageName = "home";
    const response = await this.page.goto(this.pagesUrl + "/", { waitUntil: "load" });
    assert.equal(response.status(), 200);
    this.language = await this.page.evaluate(function readLanguage() {
        return document.documentElement.lang;
    });
});

Then("the page is in {string}", function pageLanguage(language) {
    assert.equal(this.language, language);
});

Then("{string} says the text {string}", async function saysText(key, textKey) {
    const selector = selectorOf(this.pageName, key);
    const expected = textOf(this.pageName, this.language, textKey);
    // The values are handed to the page as arguments: the function runs in
    // the browser and sees nothing of this file.
    try {
        await this.page.waitForFunction(function sameText(wantedSelector, wantedText) {
            const element = document.querySelector(wantedSelector);
            return element !== null && element.textContent === wantedText;
        }, { timeout: 8000 }, selector, expected);
    } catch (error) {
        const shown = await this.page.evaluate(function readText(wantedSelector) {
            const element = document.querySelector(wantedSelector);
            return element === null ? null : element.textContent;
        }, selector);
        assert.equal(shown, expected);
    }
});

Then("{string} has the state {string}", async function hasState(key, state) {
    const selector = selectorOf(this.pageName, key);
    const shown = await this.page.evaluate(function readState(wantedSelector) {
        return document.querySelector(wantedSelector).dataset.state;
    }, selector);
    assert.equal(shown, state);
});

Then("{string} says one of the texts {string}", async function saysOneOf(key, textKeys) {
    const selector = selectorOf(this.pageName, key);
    const pageName = this.pageName;
    const language = this.language;
    const accepted = textKeys.split(",").map(function each(textKey) {
        return textOf(pageName, language, textKey.trim());
    });
    await this.page.waitForFunction(function settled(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element !== null && element.dataset.state !== "waiting";
    }, { timeout: 8000 }, selector);
    const shown = await this.page.evaluate(function readText(wantedSelector) {
        return document.querySelector(wantedSelector).textContent;
    }, selector);
    assert.ok(accepted.includes(shown), "shown: " + shown);
});

Then("the page looks as its style says", async function styled() {
    // The style is loaded and applied: the card has the border the style gives it.
    const border = await this.page.evaluate(function readBorder() {
        return getComputedStyle(document.querySelector(".card")).borderTopStyle;
    });
    assert.equal(border, "solid");
});
