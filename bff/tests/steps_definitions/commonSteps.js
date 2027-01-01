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

// What a page hands over as a file is kept in window.__saved and not
// written to the disk. The function stands alone: it is handed to the
// page as it is, before the page's script runs.
function keepSavedFiles() {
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
}

// Opens a page that connects a strap, with the pretended one in place.
async function openPageWithStrap(world, pageName) {
    world.pageName = pageName;
    await world.page.evaluateOnNewDocument(installFakeStrap, world.strapOptions);
    await world.page.evaluateOnNewDocument(keepSavedFiles);
    const response = await world.page.goto(world.pagesUrl + "/" + pageName, { waitUntil: "load" });
    assert.equal(response.status(), 200);
    world.language = await world.page.evaluate(function readLanguage() {
        return document.documentElement.lang;
    });
    // The page has looked at the browser: either a strap can be connected,
    // or the notice says why not.
    await world.page.waitForFunction(function looked(buttonSelector, noticeSelector) {
        return document.querySelector(buttonSelector).disabled === false || document.querySelector(noticeSelector).hidden === false;
    }, { timeout: 8000 }, selectorOf(pageName, "connect_button"), selectorOf(pageName, "browser_notice"));
}

When("I open the sensor check", async function openSensorCheck() {
    await openPageWithStrap(this, "sensor-check");
});

//=====================
// A press goes to where the button is: the browser is told a place on the
// screen. A page that is still being laid out moves its buttons, and on a
// slow computer the press then lands beside one. So the button is pressed
// once it can be and has stood in the same place for a few pictures of
// the screen.
//======================
When("I press {string}", async function press(key) {
    const selector = selectorOf(this.pageName, key);
    await this.page.waitForFunction(function ready(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        if (element === null || element.disabled === true) {
            return false;
        }
        const box = element.getBoundingClientRect();
        const place = [wantedSelector, box.top + window.scrollY, box.left + window.scrollX, box.width, box.height].join(" ");
        window.__still = window.__still && window.__still.place === place ? { place: place, times: window.__still.times + 1 } : { place: place, times: 1 };
        return window.__still.times >= 5;
    }, { timeout: 8000, polling: "raf" }, selector);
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
    assert.match(file.name, /^[a-z]+-[a-z]+-\d{8}T\d{6}Z\.jsonl$/);
    assert.ok(file.name.startsWith(start) && file.name.endsWith(end), file.name);
});

async function firstLineNames(page, format, version) {
    const file = await savedFile(page);
    assert.equal(file.lines[0].format, format);
    assert.equal(file.lines[0].formatVersion, version);
    assert.equal(file.lines[0].appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.ok(!Number.isNaN(Date.parse(file.lines[0].openedAt)));
}

Then("the saved file's first line names the format {string}", async function fileFormat(format) {
    await firstLineNames(this.page, format, 1);
});

Then("the saved file's first line names the format {string} in its version {int}", async function fileFormatVersion(format, version) {
    await firstLineNames(this.page, format, version);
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

Then("leaving the page does not ask before anything happened", async function leavingAtOnce() {
    assert.equal(await asksBeforeLeaving(this.page), false);
});

Then("leaving the page does not ask", async function leavingDoesNotAsk() {
    await this.page.waitForFunction(function saved() {
        return window.__saved.length === 1;
    }, { timeout: 8000 });
    assert.equal(await asksBeforeLeaving(this.page), false);
});

//=====================
// The paced breathing. Its clock is the scenario's: the circle is drawn
// from the page's clock, a scenario cannot wait five minutes, and what it
// looks at must not depend on how fast the computer is. The page is given
// a clock that stands still and goes on only when a step says so, by as
// much as it says. Nothing else is pretended: the browser draws when it
// draws, and what the page shows is read from the page.
//======================
async function withAClockThatIsMovedOn(page) {
    await page.evaluateOnNewDocument(function aClockThatIsMovedOn() {
        const opened = performance.now();
        window.__ahead = 0;
        performance.now = function now() {
            return opened + window.__ahead;
        };
    });
}

When("I open the paced breathing", async function openPacedBreathing() {
    await withAClockThatIsMovedOn(this.page);
    await openPageWithStrap(this, "paced-breathing");
});

// The sensor check with the same clock, for what it says of the time
// between packets: a packet arrives at the time the steps have moved the
// clock to.
When("I open the sensor check with a clock that is moved on", async function openSensorCheckWithClock() {
    await withAClockThatIsMovedOn(this.page);
    await openPageWithStrap(this, "sensor-check");
});

When("{float} second(s) go(es) by", async function secondsGoBy(seconds) {
    await this.page.evaluate(function moveOn(ms) {
        window.__ahead += ms;
    }, seconds * 1000);
});

Then("{string} is shown", async function isShown(key) {
    const selector = selectorOf(this.pageName, key);
    try {
        await this.page.waitForFunction(function shown(wantedSelector) {
            const element = document.querySelector(wantedSelector);
            return element.hidden === false && getComputedStyle(element).display !== "none";
        }, { timeout: 8000 }, selector);
    } catch (error) {
        assert.fail(selector + " is not shown");
    }
});

Then("the circle is between {int} and {int} percent of its full width", async function circleWidth(from, to) {
    const selector = selectorOf(this.pageName, "circle");
    // What the page's script wrote, and what the browser made of it.
    const read = await this.page.evaluate(function readWidth(wantedSelector) {
        const circle = document.querySelector(wantedSelector);
        return {
            written: Number(circle.style.getPropertyValue("--scale")),
            drawn: new DOMMatrixReadOnly(getComputedStyle(circle).transform).a
        };
    }, selector);
    assert.ok(read.written * 100 >= from && read.written * 100 <= to, "written: " + read.written);
    assert.ok(Math.abs(read.drawn - read.written) < 0.001, "drawn: " + read.drawn + ", written: " + read.written);
});

Then("the saved file has {int} line(s) of the type {string}", async function fileLinesOfType(count, type) {
    const file = await savedFile(this.page);
    assert.equal(file.lines.filter(function ofType(line) {
        return line.type === type;
    }).length, count);
});

Then("the saved file's line of the type {string} says {string}", async function fileLineSays(type, written) {
    const file = await savedFile(this.page);
    const lines = file.lines.filter(function ofType(line) {
        return line.type === type;
    });
    assert.equal(lines.length, 1, type);
    const wanted = valuesOf(written);
    for (const name of Object.keys(wanted)) {
        assert.equal(String(lines[0][name]), wanted[name], name);
    }
    assert.equal(typeof lines[0].t, "number");
});

Then("the saved file's phases are {string}", async function filePhases(written) {
    const file = await savedFile(this.page);
    const phases = file.lines.filter(function isPhase(line) {
        return line.type === "phase";
    });
    assert.equal(phases.map(function said(line) {
        return line.phase + " " + line.breath;
    }).join(", "), written);
    // Each phase is after the one before, and after the pacer was first started.
    const started = file.lines.find(function isStart(line) {
        return line.type === "pacer-started";
    });
    let last = started.t;
    for (const phase of phases) {
        assert.ok(phase.t >= last, "a phase goes back in time");
        last = phase.t;
    }
});

Then("the page shown is the paced breathing", async function shownPacedBreathing() {
    await this.page.waitForFunction(function there() {
        return location.pathname === "/paced-breathing" && document.querySelector("h1") !== null;
    }, { timeout: 8000 });
    const title = await this.page.evaluate(function readTitle() {
        return document.querySelector("h1").textContent;
    });
    assert.equal(title, textOf("paced-breathing", this.language, "pacer_title"));
});

//=====================
// The session file of the paced breathing. It is held here to the same
// shared rules the page holds it to, read from the page's own folder.
//======================
const findSessionProblems = require("frontend/src/features/findSessionProblems");

When("I type {string} into {string}", async function typeInto(text, key) {
    await this.page.type(selectorOf(this.pageName, key), text);
});

async function savedSession(page) {
    await page.waitForFunction(function saved() {
        return window.__saved.some(function isSession(file) {
            return file.name !== null && file.name.endsWith(".json") && file.text !== null;
        });
    }, { timeout: 8000 });
    const file = await page.evaluate(function readSaved() {
        return window.__saved.find(function isSession(saved) {
            return saved.name !== null && saved.name.endsWith(".json");
        });
    });
    assert.match(file.name, /^biofeedback-session-\d{8}T\d{6}Z\.json$/);
    assert.ok(file.text.endsWith("\n"));
    file.session = JSON.parse(file.text);
    return file;
}

Then("a session file is saved that the shared rules accept", async function sessionSaved() {
    const file = await savedSession(this.page);
    assert.deepEqual(findSessionProblems(file.session), []);
    assert.equal(file.session.environment.appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    // It was run from the protocol file the pages come with.
    const bytes = fs.readFileSync(path.resolve(process.cwd(), "protocols", file.session.protocol.id + ".json"));
    assert.equal(file.session.protocol.fileSHA256, require("node:crypto").createHash("sha256").update(bytes).digest("hex"));
    assert.ok(Math.abs(Date.parse(file.session.startedAt) - Date.now()) < 24 * 3600 * 1000);
});

// "participant=P-014, ended=finished stopped": what the session says, and
// its blocks one after the other.
Then("the saved session says {string}", async function sessionSays(written) {
    const session = (await savedSession(this.page)).session;
    function ofBlocks(read) {
        return session.blocks.map(read).join(" ");
    }
    const said = {
        participant: session.participant,
        sessionNumber: session.sessionNumber,
        protocol: session.protocol.id,
        protocolVersion: session.protocol.version,
        connections: session.connections.length,
        sensor: session.sensor.name,
        model: session.sensor.model,
        blocks: ofBlocks(function id(block) {
            return block.id;
        }),
        ended: ofBlocks(function ended(block) {
            return block.ended;
        }),
        packets: ofBlocks(function packets(block) {
            return block.outcomes.packets;
        }),
        received: ofBlocks(function received(block) {
            return block.outcomes.received;
        }),
        phases: session.blocks.filter(function paced(block) {
            return block.kind === "paced";
        }).map(function phases(block) {
            return block.phases.map(function turn(phase) {
                return phase.phase + " " + phase.breath;
            }).join(" ");
        }).join(" | ")
    };
    const wanted = valuesOf(written);
    for (const name of Object.keys(wanted)) {
        assert.ok(Object.hasOwn(said, name), name);
        assert.equal(String(said[name]), wanted[name], name);
    }
});

//=====================
// The page and the file are two things a person reads of one session: the
// figures of each part on the page are held to the outcomes of its block
// in the file, rounded as the page rounds them.
//======================
Then("what the page says of each part is what the saved session holds", async function pageAsSession() {
    const session = (await savedSession(this.page)).session;
    const pageName = this.pageName;
    const language = this.language;
    const shown = await this.page.evaluate(function readParts(selectors) {
        return Array.from(document.querySelectorAll(selectors.parts + " > section")).map(function lines(section) {
            const said = {};
            for (const name of Object.keys(selectors.lines)) {
                said[name] = section.querySelector(selectors.lines[name]).textContent;
            }
            return said;
        });
    }, {
        parts: selectorOf(pageName, "summary_parts"),
        lines: {
            received: selectorOf(pageName, "part_received"),
            sdnn: selectorOf(pageName, "part_sdnn"),
            rmssd: selectorOf(pageName, "part_rmssd"),
            pnn50: selectorOf(pageName, "part_pnn50")
        }
    });
    assert.equal(shown.length, session.blocks.length);
    function tenth(textKey, value) {
        return value === null ?
            textOf(pageName, language, "pacer_unknown") :
            textOf(pageName, language, textKey, { value: String(Math.round(value * 10) / 10) });
    }
    session.blocks.forEach(function same(block, place) {
        const measures = block.outcomes.measures;
        assert.equal(shown[place].received, String(block.outcomes.received), block.id);
        assert.equal(shown[place].sdnn, tenth("pacer_ms_value", measures.sdnnMs), block.id);
        assert.equal(shown[place].rmssd, tenth("pacer_ms_value", measures.rmssdMs), block.id);
        assert.equal(shown[place].pnn50, tenth("pacer_percent_value", measures.pnn50), block.id);
    });
});

//=====================
// The parts of a session: before the start, the lines of the list; once it
// is over, a card for each part that was run.
//======================
Then("the session has {int} part(s)", async function sessionParts(count) {
    const selector = selectorOf(this.pageName, "parts") + " > li";
    await this.page.waitForFunction(function counted(wantedSelector, wanted) {
        return document.querySelectorAll(wantedSelector).length === wanted;
    }, { timeout: 8000 }, selector, count);
});

Then("part {int} of the session says the text {string} with {string}", async function sessionPartSays(number, textKey, written) {
    const selector = selectorOf(this.pageName, "parts") + " > li:nth-child(" + number + ")";
    await waitForText(this.page, selector, textOf(this.pageName, this.language, textKey, valuesOf(written)));
});

Then("{int} part(s) was/were recorded", async function partsRecorded(count) {
    const selector = selectorOf(this.pageName, "summary_parts") + " > section";
    try {
        await this.page.waitForFunction(function counted(wantedSelector, wanted) {
            return document.querySelectorAll(wantedSelector).length === wanted;
        }, { timeout: 8000 }, selector, count);
    } catch (error) {
        assert.fail("not " + count + " parts were recorded");
    }
});

function inPart(world, number, key) {
    return "#part-" + number + " " + selectorOf(world.pageName, key);
}

Then("in part {int} {string} says the text {string}", async function partSays(number, key, textKey) {
    await waitForText(this.page, inPart(this, number, key), textOf(this.pageName, this.language, textKey));
});

Then("in part {int} {string} says the text {string} with {string}", async function partSaysWith(number, key, textKey, written) {
    await waitForText(this.page, inPart(this, number, key), textOf(this.pageName, this.language, textKey, valuesOf(written)));
});

Then("in part {int} {string} is not shown", async function partLineNotShown(number, key) {
    const hidden = await this.page.evaluate(function readHidden(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element.hidden === true && getComputedStyle(element).display === "none";
    }, inPart(this, number, key));
    assert.equal(hidden, true);
});

Then("the circle can be seen", async function circleSeen() {
    const selector = selectorOf(this.pageName, "circle");
    await this.page.waitForFunction(function seen(wantedSelector) {
        return getComputedStyle(document.querySelector(wantedSelector)).visibility === "visible";
    }, { timeout: 8000 }, selector);
});

Then("the circle cannot be seen", async function circleNotSeen() {
    const selector = selectorOf(this.pageName, "circle");
    await this.page.waitForFunction(function unseen(wantedSelector) {
        return getComputedStyle(document.querySelector(wantedSelector)).visibility === "hidden";
    }, { timeout: 8000 }, selector);
});

// "before rest 0 300000, paced paced 300000 600000": the blocks as the start of the session names them in the log.
Then("the saved file's start names the blocks {string}", async function fileStartBlocks(written) {
    const file = await savedFile(this.page);
    const started = file.lines.find(function isStart(line) {
        return line.type === "pacer-started";
    });
    assert.equal(started.blocks.map(function said(block) {
        return [block.id, block.kind, block.startMs, block.endMs].join(" ");
    }).join(", "), written);
});

// "1 before rest, 2 paced paced": the blocks that were shown, as the log has them.
Then("the saved file's blocks are {string}", async function fileBlocks(written) {
    const file = await savedFile(this.page);
    assert.equal(file.lines.filter(function isBlock(line) {
        return line.type === "block";
    }).map(function said(line) {
        return [line.number, line.blockId, line.kind].join(" ");
    }).join(", "), written);
});

//=====================
// The speech recording. Its camera and its microphone are pretended:
// before the page's script runs, the page is given
// tests/helpers/installFakeCamera.js in place of what the browser answers
// a page that asks for them. Everything after the asking is real: the
// face tracker and the measure of the sound run in the browser as they do
// for a person, from the files of this server.
//======================
const installFakeCamera = require(path.resolve(process.cwd(), "tests", "helpers", "installFakeCamera"));

Given("a camera and a microphone are there", function cameraThere() {
    this.pagesUrl = this.urlOf("apiRuns");
    this.cameraOptions = {};
});

Given("the browser will answer the asking with {string}", function cameraRefused(errorName) {
    this.cameraOptions.refuse = errorName;
});

Given("a browser that has no camera to ask for", function noCamera() {
    this.pagesUrl = this.urlOf("apiRuns");
    this.cameraOptions = { media: false };
});

When("I open the speech recording", async function openSpeechRecording() {
    this.pageName = "speech-recording";
    await this.page.evaluateOnNewDocument(installFakeCamera, this.cameraOptions);
    await this.page.evaluateOnNewDocument(keepSavedFiles);
    const response = await this.page.goto(this.pagesUrl + "/speech-recording", { waitUntil: "load" });
    assert.equal(response.status(), 200);
    this.language = await this.page.evaluate(function readLanguage() {
        return document.documentElement.lang;
    });
    // The page has looked at the browser: either the camera can be turned
    // on, or the notice says why not.
    await this.page.waitForFunction(function looked(buttonSelector, noticeSelector) {
        return document.querySelector(buttonSelector).disabled === false || document.querySelector(noticeSelector).hidden === false;
    }, { timeout: 8000 }, selectorOf(this.pageName, "turn_on_button"), selectorOf(this.pageName, "browser_notice"));
});

// Real time: the pictures and the sound come when the browser gives them.
When("I wait {float} second(s)", async function waitSeconds(seconds) {
    await new Promise(function later(resolve) {
        setTimeout(resolve, seconds * 1000);
    });
});

When("the camera stops by itself", async function cameraStops() {
    await this.page.evaluate(function unplug() {
        window.__camera.unplug();
    });
});

Then("the camera and the microphone were given back", async function cameraGivenBack() {
    await this.page.waitForFunction(function stopped() {
        return window.__camera.allStopped();
    }, { timeout: 8000 });
});

Then("the camera and the microphone were asked for {int} time(s)", async function cameraAsked(times) {
    const asked = await this.page.evaluate(function readAsked() {
        return window.__camera.asked;
    });
    assert.equal(asked.length, times);
    // The sound is asked for as the microphone gives it, with none of the browser's changes.
    for (const one of asked) {
        assert.deepEqual(one.audio, { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 });
        assert.equal(typeof one.video, "object");
    }
});

Then("the saved file's types, each once, are {string}", async function fileTypesOnce(types) {
    const file = await savedFile(this.page);
    const seen = [];
    for (const line of file.lines.slice(1)) {
        if (!seen.includes(line.type)) {
            seen.push(line.type);
        }
    }
    assert.equal(seen.join(", "), types);
});

// Where two things go on at once (the pictures and the sound), which is
// written first is not for a scenario to say.
Then("the saved file's types, in no order, are {string}", async function fileTypesInNoOrder(types) {
    const file = await savedFile(this.page);
    const seen = new Set(file.lines.slice(1).map(function typeOf(line) {
        return line.type;
    }));
    assert.deepEqual(Array.from(seen).sort(), types.split(", ").sort());
});

Then("the saved file has more than {int} lines of the type {string}", async function fileManyLinesOfType(count, type) {
    const file = await savedFile(this.page);
    const found = file.lines.filter(function ofType(line) {
        return line.type === type;
    }).length;
    assert.ok(found > count, type + ": " + found);
});

//=====================
// What a recording's lines hold, and that they hold nothing else: no
// picture and no sound, only numbers. The pretended camera shows no face,
// so every picture has no points; what a picture with a face keeps is in
// the unit tests.
//======================
Then("the saved recording holds numbers only, in windows of sound that follow one another", async function recordingNumbersOnly() {
    const file = await savedFile(this.page);
    const lines = file.lines;
    const meter = lines.find(function isMeter(line) {
        return line.type === "meter-ready";
    });
    assert.ok(Number.isInteger(meter.windowSamples) && meter.windowSamples * 100 === meter.sampleRate);
    const started = lines.findIndex(function isStart(line) {
        return line.type === "recording-started";
    });
    const ended = lines.findIndex(function isEnd(line) {
        return line.type === "recording-ended";
    });
    assert.ok(started > 0 && ended > started);

    const pictures = lines.filter(function isPicture(line) {
        return line.type === "picture";
    });
    const windows = lines.filter(function isWindow(line) {
        return line.type === "loudness";
    });
    // Every picture and every window of sound is between the start and the end.
    for (const line of pictures.concat(windows)) {
        const at = lines.indexOf(line);
        assert.ok(at > started && at < ended, line.type);
    }
    for (const picture of pictures) {
        assert.deepEqual(Object.keys(picture), ["type", "t", "presented", "captureTime", "presentationTime", "mediaTime", "width", "height", "trackMs", "points", "matrix"]);
        assert.equal(picture.points, null);
        assert.equal(picture.matrix, null);
        assert.equal(picture.width, 640);
        assert.equal(picture.height, 480);
        assert.ok(picture.trackMs >= 0);
    }
    for (let index = 1; index < pictures.length; index += 1) {
        assert.ok(pictures[index].t > pictures[index - 1].t);
        assert.ok(pictures[index].presented > pictures[index - 1].presented);
    }
    // The pretended tone: a tenth of the loudest at its top, and that over
    // the root of two all along. On a computer short of time the browser
    // now and then has no sound to hand from the pretended microphone, and
    // a window is silent or holds part of a wave: no window is louder than
    // the tone, and most hold it whole.
    let whole = 0;
    for (const window of windows) {
        assert.deepEqual(Object.keys(window), ["type", "t", "frame", "rms", "peak"]);
        assert.ok(window.peak >= 0 && window.peak < 0.105, "peak " + window.peak);
        assert.ok(window.rms >= 0 && window.rms <= window.peak, "rms " + window.rms + " with peak " + window.peak);
        if (Math.abs(window.peak - 0.1) < 0.005 && Math.abs(window.rms - 0.1 / Math.SQRT2) < 0.005) {
            whole += 1;
        }
    }
    assert.ok(whole * 2 > windows.length, whole + " of " + windows.length + " windows hold the tone");
    for (let index = 1; index < windows.length; index += 1) {
        assert.equal(windows[index].frame - windows[index - 1].frame, meter.windowSamples);
    }
    // The two clocks are written at the start, at the end, and in between.
    const clocks = lines.filter(function isClock(line) {
        return line.type === "clock";
    });
    assert.ok(clocks.length >= 2);
    assert.equal(lines[started + 1].type, "clock");
    assert.equal(lines[ended - 1].type, "clock");
    for (const clock of clocks) {
        assert.deepEqual(Object.keys(clock), ["type", "t", "contextTime", "performanceTime", "currentTime", "baseLatency", "outputLatency"]);
    }
});

Then("the saved file says which tracker ran and with which model", async function fileTracker() {
    const file = await savedFile(this.page);
    const tracker = file.lines.find(function isTracker(line) {
        return line.type === "tracker-ready";
    });
    const model = fs.readFileSync(path.resolve(process.cwd(), "frontend", "models", "face_landmarker.task"));
    assert.equal(tracker.package, "@mediapipe/tasks-vision");
    assert.equal(tracker.packageVersion, require(path.resolve(process.cwd(), "package.json")).dependencies["@mediapipe/tasks-vision"]);
    assert.equal(tracker.delegate, "CPU");
    assert.equal(tracker.modelSHA256, require("node:crypto").createHash("sha256").update(model).digest("hex"));
    assert.deepEqual(tracker.confidences, { detection: 0.5, presence: 0.5, tracking: 0.5 });
    assert.equal(tracker.points.length, 50);
    assert.ok(tracker.loadMs > 0);
    const camera = file.lines.find(function isCamera(line) {
        return line.type === "camera-on";
    });
    assert.deepEqual(Object.keys(camera), ["type", "t", "video", "audio"]);
    assert.deepEqual(Object.keys(camera.video), ["width", "height", "frameRate"]);
    assert.deepEqual(Object.keys(camera.audio), ["sampleRate", "channelCount", "echoCancellation", "noiseSuppression", "autoGainControl", "latency"]);
});

Then("the page shown is the speech recording", async function shownSpeechRecording() {
    await this.page.waitForFunction(function there() {
        return location.pathname === "/speech-recording" && document.querySelector("h1") !== null;
    }, { timeout: 8000 });
    const title = await this.page.evaluate(function readTitle() {
        return document.querySelector("h1").textContent;
    });
    assert.equal(title, textOf("speech-recording", this.language, "speech_title"));
    this.pageName = "speech-recording";
});
