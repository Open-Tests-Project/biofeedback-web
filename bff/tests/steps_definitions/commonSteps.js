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

function textOf(pageName, language, key, values) {
    const folder = path.resolve(process.cwd(), "locales", language);
    const texts = Object.assign(
        {},
        JSON.parse(fs.readFileSync(path.resolve(folder, "common.json"), "utf8")),
        JSON.parse(fs.readFileSync(path.resolve(folder, pageName + ".json"), "utf8"))
    );
    assert.ok(Object.hasOwn(texts, key), "the texts of '" + pageName + "' have no '" + key + "'");
    return translate(texts, key, Object.assign({ version: apiPackage.version }, values || {}));
}

// "name=Polar H10, value=62" as { name: "Polar H10", value: "62" }.
function valuesOf(written) {
    const values = {};
    for (const pair of written.split(", ")) {
        const at = pair.indexOf("=");
        assert.ok(at > 0, "a value is written name=value: " + pair);
        values[pair.slice(0, at)] = pair.slice(at + 1);
    }
    return values;
}

// Waits until the element says the text, and says what it shows when it never does.
async function waitForText(page, selector, expected) {
    try {
        await page.waitForFunction(function sameText(wantedSelector, wantedText) {
            const element = document.querySelector(wantedSelector);
            return element !== null && element.textContent === wantedText;
        }, { timeout: 8000 }, selector, expected);
    } catch (error) {
        const shown = await page.evaluate(function readText(wantedSelector) {
            const element = document.querySelector(wantedSelector);
            return element === null ? null : element.textContent;
        }, selector);
        assert.equal(shown, expected);
    }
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
    await waitForText(this.page, selector, expected);
});

Then("{string} says the text {string} with {string}", async function saysTextWith(key, textKey, written) {
    const selector = selectorOf(this.pageName, key);
    await waitForText(this.page, selector, textOf(this.pageName, this.language, textKey, valuesOf(written)));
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

//=====================
// The sensor check. Its strap is pretended: before the page's script runs,
// the page is given tests/helpers/installFakeStrap.js in place of the
// browser's Bluetooth, and the steps play the strap through window.__strap.
// What the page hands over as a file is kept in window.__saved and not
// written to the disk.
//======================
const installFakeStrap = require(path.resolve(process.cwd(), "tests", "helpers", "installFakeStrap"));

Given("a strap is near", function strapNear() {
    this.pagesUrl = this.urlOf("apiRuns");
    this.strapOptions = {};
});

Given("the person will close the list without choosing", function chooserClosed() {
    this.strapOptions.chooser = "closed";
});

Given("the strap will not answer", function strapSilent() {
    this.strapOptions.reach = false;
});

Given("the strap will answer late", function strapLate() {
    this.strapOptions.reach = "late";
});

Given("a browser that has no Bluetooth", function noBluetooth() {
    this.pagesUrl = this.urlOf("apiRuns");
    this.strapOptions = { bluetooth: false };
});

When("I open the sensor check", async function openSensorCheck() {
    this.pageName = "sensor-check";
    await this.page.evaluateOnNewDocument(installFakeStrap, this.strapOptions);
    await this.page.evaluateOnNewDocument(function keepSavedFiles() {
        window.__saved = [];
        const makeAddress = URL.createObjectURL;
        URL.createObjectURL = function createObjectURL(blob) {
            const saved = { name: null, text: null };
            window.__saved.push(saved);
            blob.text().then(function keep(text) {
                saved.text = text;
            });
            return makeAddress.call(URL, blob);
        };
        const click = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function clickLink() {
            if (this.download !== "" && window.__saved.length > 0) {
                window.__saved[window.__saved.length - 1].name = this.download;
                return undefined;
            }
            return click.call(this);
        };
    });
    const response = await this.page.goto(this.pagesUrl + "/sensor-check", { waitUntil: "load" });
    assert.equal(response.status(), 200);
    this.language = await this.page.evaluate(function readLanguage() {
        return document.documentElement.lang;
    });
    // The page has looked at the browser: either a strap can be connected,
    // or the notice says why not.
    await this.page.waitForFunction(function looked(buttonSelector, noticeSelector) {
        return document.querySelector(buttonSelector).disabled === false || document.querySelector(noticeSelector).hidden === false;
    }, { timeout: 8000 }, selectorOf("sensor-check", "connect_button"), selectorOf("sensor-check", "browser_notice"));
});

When("I press {string}", async function press(key) {
    const selector = selectorOf(this.pageName, key);
    await this.page.waitForFunction(function ready(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element !== null && element.disabled !== true;
    }, { timeout: 8000 }, selector);
    await this.page.click(selector);
});

When("the strap sends {string}", async function strapSends(written) {
    // A strap sends once it has been told to.
    await this.page.waitForFunction(function sending() {
        return window.__strap.notifying === true;
    }, { timeout: 8000 });
    const sent = await this.page.evaluate(function send(bytes) {
        return window.__strap.send(bytes);
    }, written);
    assert.equal(sent, true);
});

When("the strap goes out of reach", async function strapDrops() {
    await this.page.evaluate(function drop() {
        window.__strap.drop();
    });
});

async function waitForDisabled(page, selector, disabled) {
    try {
        await page.waitForFunction(function sameState(wantedSelector, wanted) {
            return document.querySelector(wantedSelector).disabled === wanted;
        }, { timeout: 8000 }, selector, disabled);
    } catch (error) {
        assert.fail(selector + (disabled ? " can be pressed" : " cannot be pressed"));
    }
}

Then("{string} can be pressed", async function canBePressed(key) {
    await waitForDisabled(this.page, selectorOf(this.pageName, key), false);
});

Then("{string} cannot be pressed", async function cannotBePressed(key) {
    await waitForDisabled(this.page, selectorOf(this.pageName, key), true);
});

Then("{string} is not shown", async function notShown(key) {
    const hidden = await this.page.evaluate(function readHidden(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element.hidden === true && getComputedStyle(element).display === "none";
    }, selectorOf(this.pageName, key));
    assert.equal(hidden, true);
});

Then("the person was asked to choose a strap {int} time(s)", async function askedTimes(times) {
    const asked = await this.page.evaluate(function readAsked() {
        return window.__strap.asked.length;
    });
    assert.equal(asked, times);
});

Then("the strap was told to stop sending", async function toldToStop() {
    await this.page.waitForFunction(function stopped() {
        return window.__strap.stops === 1 && window.__strap.device.gatt.connected === false;
    }, { timeout: 8000 });
});

async function savedFile(page) {
    await page.waitForFunction(function saved() {
        return window.__saved.length === 1 && window.__saved[0].text !== null && window.__saved[0].name !== null;
    }, { timeout: 8000 });
    const file = await page.evaluate(function readSaved() {
        return window.__saved[0];
    });
    assert.ok(file.text.endsWith("\n"));
    file.lines = file.text.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    return file;
}

Then("a file is saved whose name starts with {string} and ends with {string}", async function fileSaved(start, end) {
    const file = await savedFile(this.page);
    assert.match(file.name, /^sensor-check-\d{8}T\d{6}Z\.jsonl$/);
    assert.ok(file.name.startsWith(start) && file.name.endsWith(end), file.name);
});

Then("the saved file's first line names the format {string}", async function fileFormat(format) {
    const file = await savedFile(this.page);
    assert.equal(file.lines[0].format, format);
    assert.equal(file.lines[0].formatVersion, 1);
    assert.equal(file.lines[0].appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.ok(!Number.isNaN(Date.parse(file.lines[0].openedAt)));
});

Then("the saved file's lines are of the types {string}", async function fileTypes(types) {
    const file = await savedFile(this.page);
    assert.deepEqual(file.lines.slice(1).map(function type(line) {
        return line.type;
    }), types.split(", "));
    // Times never go back, and each is a number of milliseconds.
    const times = file.lines.slice(1).map(function time(line) {
        return line.t;
    });
    for (let index = 0; index < times.length; index += 1) {
        assert.equal(typeof times[index], "number");
        assert.ok(index === 0 || times[index] >= times[index - 1]);
    }
});

Then("the saved file's packets are {string} and {string}", async function filePackets(first, second) {
    const file = await savedFile(this.page);
    assert.deepEqual(file.lines.filter(function isPacket(line) {
        return line.type === "packet";
    }).map(function bytes(line) {
        return line.bytes;
    }), [first, second]);
});

Then("the page shown is the sensor check", async function shownSensorCheck() {
    await this.page.waitForFunction(function there() {
        return location.pathname === "/sensor-check" && document.querySelector("h1") !== null;
    }, { timeout: 8000 });
    const title = await this.page.evaluate(function readTitle() {
        return document.querySelector("h1").textContent;
    });
    assert.equal(title, textOf("sensor-check", this.language, "sensor_title"));
});

When("the strap answers", async function strapAnswers() {
    await this.page.evaluate(function answer() {
        window.__strap.answer();
    });
});

Then("the strap is not connected", async function strapNotConnected() {
    // The late answer is first taken up (the strap is told to send), then let go.
    await this.page.waitForFunction(function letGo() {
        return window.__strap.connects === 1 && window.__strap.stops === 1 && window.__strap.device.gatt.connected === false;
    }, { timeout: 8000 });
});

// Whether the page asks before it is left: what the browser does with the
// page's answer to "beforeunload", without leaving.
async function asksBeforeLeaving(page) {
    return page.evaluate(function leave() {
        const event = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    });
}

Then("leaving the page asks first", async function leavingAsks() {
    assert.equal(await asksBeforeLeaving(this.page), true);
});

Then("leaving the page does not ask", async function leavingDoesNotAsk() {
    await this.page.waitForFunction(function saved() {
        return window.__saved.length === 1;
    }, { timeout: 8000 });
    assert.equal(await asksBeforeLeaving(this.page), false);
});
