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
// written to the disk: whatever a link with a file's name is clicked
// for. An address the page makes for another use, as for a video it
// plays, is no saved file. The function stands alone: it is handed to
// the page as it is, before the page's script runs.
function keepSavedFiles() {
    window.__saved = [];
    // Each file itself, in the same order, for a step that plays one.
    window.__savedBlobs = [];
    const made = new Map();
    const makeAddress = URL.createObjectURL;
    URL.createObjectURL = function createObjectURL(blob) {
        const address = makeAddress.call(URL, blob);
        made.set(address, blob);
        return address;
    };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function clickLink() {
        const blob = made.get(this.href);
        if (this.download === "" || blob === undefined) {
            return click.call(this);
        }
        const saved = { name: this.download, text: null, type: blob.type, bytes: blob.size, sha256: null };
        window.__saved.push(saved);
        window.__savedBlobs.push(blob);
        blob.text().then(function keep(text) {
            saved.text = text;
        });
        blob.arrayBuffer().then(function mark(bytes) {
            return crypto.subtle.digest("SHA-256", bytes);
        }).then(function keepMark(mark) {
            saved.sha256 = Array.from(new Uint8Array(mark), function pair(byte) {
                return byte.toString(16).padStart(2, "0");
            }).join("");
        });
        return undefined;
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
        return window.__saved.length >= 1;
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

//=====================
// The marks. The recording that is opened is made up by
// tests/helpers/makeSpeechLog.js: a drawn face and a voice that is a
// number, in the words of the recording page's own log. It is handed to
// the page's field as a file, as a person choosing one does, and is
// written to no disk. Everything else is the page's own: it reads the
// file, works out the signals and the marks, and draws.
//======================
const makeSpeechLog = require(path.resolve(process.cwd(), "tests", "helpers", "makeSpeechLog"));

const MADE_UP_NAME = "speech-recording-20270101T102030Z.jsonl";

When("I open the marks", async function openMarks() {
    this.pageName = "speech-marks";
    await this.page.evaluateOnNewDocument(keepSavedFiles);
    const response = await this.page.goto(this.pagesUrl + "/speech-marks", { waitUntil: "load" });
    assert.equal(response.status(), 200);
    this.language = await this.page.evaluate(function readLanguage() {
        return document.documentElement.lang;
    });
});

async function chooseFile(world, name, text) {
    world.chosenFile = { name: name, text: text };
    await world.page.evaluate(function choose(selector, fileName, fileText) {
        const transfer = new DataTransfer();
        transfer.items.add(new File([fileText], fileName));
        const field = document.querySelector(selector);
        field.files = transfer.files;
        field.dispatchEvent(new Event("change", { bubbles: true }));
    }, selectorOf(world.pageName, "file_input"), name, text);
}

When("I choose a made-up recording", async function chooseRecording() {
    await chooseFile(this, MADE_UP_NAME, makeSpeechLog());
});

// The second recording of the file is another phrase, said twice.
When("I choose a made-up file of two recordings", async function chooseTwoRecordings() {
    const second = {
        number: 2, phrase: "Mommy bakes pot pies", startedAt: 20000, lengthMs: 5000,
        repetitions: [{ atMs: 1000, openingMs: 400, heights: [0.30, 0.20, 0.25] }, { atMs: 3000, openingMs: 400, heights: [0.26, 0.24, 0.21] }]
    };
    await chooseFile(this, MADE_UP_NAME, makeSpeechLog({ recordings: [makeSpeechLog.USUAL, second] }));
});

When("I choose a made-up recording whose pictures lack the points of the lips", async function chooseWithoutPoints() {
    await chooseFile(this, MADE_UP_NAME, makeSpeechLog({ points: [33, 133, 362, 263] }));
});

When("I choose a file that is no recording", async function chooseOtherFile() {
    await chooseFile(this, "notes.jsonl", "{\"format\":\"something-else\",\"formatVersion\":1}\n{\"type\":\"picture\",\"t\":1}\n");
});

When("I choose recording {int} of the file", async function chooseRecordingOfFile(number) {
    await this.page.select(selectorOf(this.pageName, "recording_select"), String(number - 1));
});

Then("{int} repetition(s) is/are listed", async function repetitionsListed(count) {
    const selector = selectorOf(this.pageName, "repetitions") + " > li";
    try {
        await this.page.waitForFunction(function counted(wantedSelector, wanted) {
            return document.querySelectorAll(wantedSelector).length === wanted;
        }, { timeout: 8000 }, selector, count);
    } catch (error) {
        const listed = await this.page.evaluate(function count(wantedSelector) {
            return document.querySelectorAll(wantedSelector).length;
        }, selector);
        assert.equal(listed, count);
    }
});

function inRepetition(world, number, key) {
    return "#repetition-" + number + " " + selectorOf(world.pageName, key);
}

Then("in repetition {int} {string} says the text {string}", async function repetitionSays(number, key, textKey) {
    await waitForText(this.page, inRepetition(this, number, key), textOf(this.pageName, this.language, textKey));
});

Then("in repetition {int} {string} says the text {string} with {string}", async function repetitionSaysWith(number, key, textKey, written) {
    await waitForText(this.page, inRepetition(this, number, key), textOf(this.pageName, this.language, textKey, valuesOf(written)));
});

Then("in repetition {int} {string} has the state {string}", async function repetitionState(number, key, state) {
    const shown = await this.page.evaluate(function readState(wantedSelector) {
        return document.querySelector(wantedSelector).dataset.state;
    }, inRepetition(this, number, key));
    assert.equal(shown, state);
});

Then("repetition {int} starts at {string} and ends at {string}", async function repetitionTimes(number, start, end) {
    const selectors = [inRepetition(this, number, "repetition_start"), inRepetition(this, number, "repetition_end")];
    try {
        await this.page.waitForFunction(function held(startSelector, endSelector, wantedStart, wantedEnd) {
            const first = document.querySelector(startSelector);
            const second = document.querySelector(endSelector);
            return first !== null && second !== null && first.value === wantedStart && second.value === wantedEnd;
        }, { timeout: 8000 }, selectors[0], selectors[1], start, end);
    } catch (error) {
        const held = await this.page.evaluate(function read(startSelector, endSelector) {
            return [document.querySelector(startSelector).value, document.querySelector(endSelector).value];
        }, selectors[0], selectors[1]);
        assert.deepEqual(held, [start, end]);
    }
});

// As a person does: into the field, what is there taken away, the time
// typed, and out of the field again.
When("I type {string} as the {word} of repetition {int}", async function typeMark(text, side, number) {
    assert.ok(side === "start" || side === "end", side);
    const selector = inRepetition(this, number, "repetition_" + side);
    await this.page.focus(selector);
    await this.page.evaluate(function selectAll(wantedSelector) {
        document.querySelector(wantedSelector).select();
    }, selector);
    await this.page.keyboard.press("Backspace");
    await this.page.keyboard.type(text);
    await this.page.evaluate(function leave(wantedSelector) {
        document.querySelector(wantedSelector).blur();
    }, selector);
});

When("I choose the {word} of repetition {int}", async function chooseMark(side, number) {
    assert.ok(side === "start" || side === "end", side);
    await this.page.focus(inRepetition(this, number, "repetition_" + side));
});

// A click of the mouse on the drawing, as far from its left edge as the
// page's own scale puts the time.
When("I click the drawing at {float} second(s)", async function clickDrawing(seconds) {
    const unitsASecond = require(path.resolve(process.cwd(), "frontend", "pages", "speech-marks", "context")).unitsASecond;
    const box = await this.page.evaluate(function place(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        element.scrollIntoView({ block: "center", inline: "start" });
        const rectangle = element.getBoundingClientRect();
        return { left: rectangle.left, top: rectangle.top, height: rectangle.height };
    }, selectorOf(this.pageName, "chart"));
    await this.page.mouse.click(box.left + seconds * unitsASecond, box.top + box.height / 2);
});

When("I remove repetition {int}", async function removeRepetition(number) {
    await this.page.evaluate(function press(wantedSelector) {
        document.querySelector(wantedSelector).click();
    }, inRepetition(this, number, "repetition_remove"));
});

Then("the drawing shows the lips, how fast they move and the voice, with {int} marks on {int} bands", async function drawingShows(marks, bands) {
    const pageName = this.pageName;
    const drawn = await this.page.evaluate(function read(selectors) {
        function points(selector) {
            return document.querySelector(selector).getAttribute("points").split(" ").filter(function any(point) {
                return point !== "";
            }).length;
        }
        const chart = document.querySelector(selectors.chart);
        return {
            width: Number(chart.getAttribute("width")),
            shown: chart.getBoundingClientRect().width,
            lips: points(selectors.lips),
            speed: points(selectors.speed),
            loudness: points(selectors.loudness),
            marks: document.querySelectorAll(selectors.lines + " > line").length,
            labels: Array.from(document.querySelectorAll(selectors.lines + " > text"), function number(label) {
                return label.textContent;
            }).join(" "),
            bands: document.querySelectorAll(selectors.bands + " > rect").length,
            ticks: document.querySelectorAll(selectors.ticks + " > text").length,
            lineColor: getComputedStyle(document.querySelector(selectors.lips)).stroke,
            fill: getComputedStyle(document.querySelector(selectors.lips)).fill
        };
    }, {
        chart: selectorOf(pageName, "chart"), lips: selectorOf(pageName, "trace_lips"), speed: selectorOf(pageName, "trace_speed"),
        loudness: selectorOf(pageName, "trace_loudness"), lines: selectorOf(pageName, "chart_lines"), bands: selectorOf(pageName, "chart_bands"),
        ticks: selectorOf(pageName, "chart_ticks")
    });
    // The made-up recording: 9.03 s at 200 units a second, 226 pictures, 901 windows of sound, a second written ten times.
    assert.equal(drawn.width, 1806);
    assert.equal(drawn.shown, 1806);
    assert.equal(drawn.lips, 226);
    assert.equal(drawn.speed, 225);
    assert.equal(drawn.loudness, 901);
    assert.equal(drawn.ticks, 10);
    assert.equal(drawn.marks, marks);
    assert.equal(drawn.bands, bands);
    // Each repetition's number stands at its start.
    assert.equal(drawn.labels, Array.from({ length: marks / 2 }, function number(unused, place) {
        return String(place + 1);
    }).join(" "));
    // The style reached the drawing: a line is drawn, and is not filled.
    assert.notEqual(drawn.lineColor, "none");
    assert.equal(drawn.fill, "none");
});

Then("the drawing shows nothing", async function drawingEmpty() {
    const pageName = this.pageName;
    const drawn = await this.page.evaluate(function read(chart, lips, lines, overlay) {
        return [document.querySelector(chart).getAttribute("width"), document.querySelector(lips).getAttribute("points"),
            document.querySelectorAll(lines + " > *").length, document.querySelectorAll(overlay + " > *").length];
    }, selectorOf(pageName, "chart"), selectorOf(pageName, "trace_lips"), selectorOf(pageName, "chart_lines"), selectorOf(pageName, "overlay_lines"));
    assert.deepEqual(drawn, ["0", "", 0, 0]);
});

async function savedMarks(page) {
    await page.waitForFunction(function saved() {
        return window.__saved.length === 1 && window.__saved[0].text !== null && window.__saved[0].name !== null;
    }, { timeout: 8000 });
    const file = await page.evaluate(function readSaved() {
        return window.__saved[0];
    });
    file.marks = JSON.parse(file.text);
    return file;
}

Then("the marks are saved in a file named {string}", async function marksSaved(name) {
    const file = await savedMarks(this.page);
    assert.equal(file.name, name);
    assert.equal(file.marks.format, "open-tests/biofeedback-speech-marks");
    assert.equal(file.marks.formatVersion, 1);
    assert.equal(file.marks.appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.match(file.marks.savedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
});

Then("the saved marks name the recording that was chosen, by its name and the fingerprint of its bytes", async function marksNameRecording() {
    const file = await savedMarks(this.page);
    assert.equal(file.marks.recording.file, this.chosenFile.name);
    assert.equal(file.marks.recording.sha256, require("node:crypto").createHash("sha256").update(this.chosenFile.text, "utf8").digest("hex"));
    assert.equal(file.marks.recording.openedAt, "2027-01-01T10:20:30.456Z");
});

Then("the saved marks are of recording {int}, the phrase {string}", async function marksOfRecording(number, phrase) {
    const file = await savedMarks(this.page);
    assert.equal(file.marks.recording.number, number);
    assert.equal(file.marks.recording.phrase, phrase);
});

// "6100-6900 proposed, 6200-6900 moved, 5000-6000 added": the marks in
// milliseconds of the recording's clock, and where each comes from.
Then("the saved marks are {string}", async function marksAre(written) {
    const file = await savedMarks(this.page);
    const saved = file.marks.marks.map(function short(mark) {
        let origin = "added";
        if (mark.proposed !== null) {
            origin = mark.proposed.startMs === mark.startMs && mark.proposed.endMs === mark.endMs ? "proposed" : "moved";
        }
        return mark.startMs + "-" + mark.endMs + " " + origin;
    });
    assert.deepEqual(saved, written.split(", "));
});

Then("the saved marks give {int} record(s) and leave out {string}", async function marksGive(records, written) {
    const file = await savedMarks(this.page);
    assert.equal(file.marks.result.records, records);
    const refused = file.marks.marks.filter(function left(mark) {
        return mark.refused !== null;
    }).map(function reason(mark) {
        assert.equal(mark.gives, null);
        return mark.refused;
    });
    assert.deepEqual(refused, written === "" ? [] : written.split(", "));
});

Then("the index in the saved marks is the one the page shows, with the settings it was worked out with", async function marksIndex() {
    const file = await savedMarks(this.page);
    const context = require(path.resolve(process.cwd(), "frontend", "pages", "speech-marks", "context"));
    assert.deepEqual(file.marks.signal, context.signal);
    assert.deepEqual(file.marks.cut, context.cut);
    assert.deepEqual(file.marks.index, context.index);
    assert.equal(typeof file.marks.result.index, "number");
    assert.equal(file.marks.result.deviations.length, 50);
    const shown = textOf(this.pageName, this.language, "marks_index_value", { value: new Intl.NumberFormat(this.language, { maximumFractionDigits: 1 }).format(file.marks.result.index) });
    await waitForText(this.page, selectorOf(this.pageName, "index_value"), shown);
});

Then("the saved marks hold no point of a face and no sound", async function marksHoldNoFace() {
    const file = await savedMarks(this.page);
    assert.deepEqual(Object.keys(file.marks), ["format", "formatVersion", "savedAt", "appVersion", "recording", "signal", "cut", "index", "marks", "result"]);
    // Shorter than a single picture's line of the recording, many times over.
    assert.ok(file.text.length < 6000, String(file.text.length));
    assert.ok(!file.text.includes("rms") && !file.text.includes("\"points\": [\n"));
});

Then("the page shown is the marks", async function shownMarks() {
    await this.page.waitForFunction(function there() {
        return location.pathname === "/speech-marks" && document.querySelector("h1") !== null;
    }, { timeout: 8000 });
    const title = await this.page.evaluate(function readTitle() {
        return document.querySelector("h1").textContent;
    });
    assert.equal(title, textOf("speech-marks", this.language, "marks_title"));
    this.pageName = "speech-marks";
});

// Whether a start or an end can be seen in the part of the drawing that is shown.
Then("the {word} of repetition {int} can be seen in the drawing", async function markSeen(side, number) {
    assert.ok(side === "start" || side === "end", side);
    const unitsASecond = require(path.resolve(process.cwd(), "frontend", "pages", "speech-marks", "context")).unitsASecond;
    const seen = await this.page.evaluate(function read(scrollSelector, fieldSelector) {
        const scroll = document.querySelector(scrollSelector);
        return { from: scroll.scrollLeft, shown: scroll.clientWidth, seconds: Number(document.querySelector(fieldSelector).value) };
    }, selectorOf(this.pageName, "chart_scroll"), inRepetition(this, number, "repetition_" + side));
    const place = seen.seconds * unitsASecond;
    assert.ok(place >= seen.from && place <= seen.from + seen.shown, JSON.stringify(seen));
});

// The small drawing: a line for each repetition that gave a record, and
// the chosen one, if it gave a record, drawn last and heavier.
Then("the repetitions are laid over one another in {int} line(s), {int} of them chosen", async function overlaid(count, chosen) {
    const selector = selectorOf(this.pageName, "overlay_lines") + " > polyline";
    try {
        await this.page.waitForFunction(function counted(wantedSelector, wanted, wantedChosen) {
            const lines = Array.from(document.querySelectorAll(wantedSelector));
            return lines.length === wanted && lines.filter(function isChosen(line) {
                return line.dataset.chosen === "true";
            }).length === wantedChosen;
        }, { timeout: 8000 }, selector, count, chosen);
    } catch (error) {
        assert.fail("not " + count + " lines with " + chosen + " chosen");
    }
    const drawn = await this.page.evaluate(function read(wantedSelector) {
        const lines = Array.from(document.querySelectorAll(wantedSelector));
        return {
            points: lines.map(function each(line) {
                return line.getAttribute("points").split(" ").length;
            }),
            lastChosen: lines.length > 0 && lines[lines.length - 1].dataset.chosen === "true",
            fill: lines.length > 0 ? getComputedStyle(lines[0]).fill : "none",
            shown: lines.length > 0 ? lines[0].getBoundingClientRect().width : 1
        };
    }, selector);
    assert.deepEqual(drawn.points, new Array(count).fill(200));
    assert.equal(drawn.lastChosen, chosen === 1);
    assert.equal(drawn.fill, "none");
    assert.ok(drawn.shown > 0);
});

//=====================
// The video of a speech recording: the file the browser's own recorder
// writes of the pretended camera and microphone. The log is saved first
// (window.__saved[0]) and the video after it.
//======================
When("I untick {string}", async function untick(key) {
    const selector = selectorOf(this.pageName, key);
    await this.page.click(selector);
    const ticked = await this.page.evaluate(function read(wantedSelector) {
        return document.querySelector(wantedSelector).checked;
    }, selector);
    assert.equal(ticked, false);
});

Then("the video of recording {int} is saved as the file the log names, by its name, its size and the mark of its bytes", async function videoSaved(number) {
    await this.page.waitForFunction(function saved() {
        return window.__saved.length === 2 && window.__saved[1].name !== null && window.__saved[1].sha256 !== null;
    }, { timeout: 8000 });
    const files = await this.page.evaluate(function readSaved() {
        return window.__saved.map(function short(file) {
            return { name: file.name, type: file.type, bytes: file.bytes, sha256: file.sha256, text: file.name.endsWith(".jsonl") ? file.text : null };
        });
    });
    const lines = files[0].text.trimEnd().split("\n").map(function read(line) {
        return JSON.parse(line);
    });
    const ended = lines.filter(function isEnd(line) {
        return line.type === "video-ended" && line.number === number;
    });
    assert.equal(ended.length, 1);
    const video = files[1];
    assert.match(video.name, new RegExp("^speech-recording-\\d{8}T\\d{6}Z-" + number + "\\.(mp4|webm)$"));
    // The video's name is the log's own with the number of the recording.
    assert.equal(video.name.replace(/-\d+\.(mp4|webm)$/, ""), files[0].name.replace(/\.jsonl$/, ""));
    assert.ok(video.bytes > 1000, String(video.bytes));
    assert.deepEqual({ file: ended[0].file, bytes: ended[0].bytes, sha256: ended[0].sha256, mimeType: ended[0].mimeType },
        { file: video.name, bytes: video.bytes, sha256: video.sha256, mimeType: video.type });
    assert.match(ended[0].sha256, /^[0-9a-f]{64}$/);
    assert.ok(ended[0].videoBitsPerSecond > 0 && ended[0].audioBitsPerSecond > 0);
    // Where the video's time begins: asked for after the recording began, and running a little after that.
    const begun = lines.find(function isStart(line) {
        return line.type === "recording-started" && line.number === number;
    });
    const started = lines.find(function isStart(line) {
        return line.type === "video-started" && line.number === number;
    });
    const running = lines.find(function isRunning(line) {
        return line.type === "video-running" && line.number === number;
    });
    assert.equal(started.mimeType, video.type);
    assert.ok(started.t >= begun.t && started.t - begun.t < 50, JSON.stringify([begun.t, started.t]));
    assert.ok(running.t >= started.t && running.t - started.t < 1000, JSON.stringify([started.t, running.t]));
});

Then("the saved video can be played: it holds the camera's picture and the sound, for about as long as the recording lasted", async function videoPlays() {
    const found = await this.page.evaluate(async function play() {
        const video = document.createElement("video");
        video.muted = true;
        video.src = URL.createObjectURL(window.__savedBlobs[1]);
        await new Promise(function loaded(resolve, reject) {
            video.onloadedmetadata = resolve;
            video.onerror = function failed() {
                reject(new Error("The video cannot be read"));
            };
        });
        // Somewhere in the middle: a picture can be gone to.
        video.currentTime = video.duration / 2;
        await new Promise(function sought(resolve) {
            video.onseeked = resolve;
        });
        const lines = window.__saved[0].text.trimEnd().split("\n").map(function read(line) {
            return JSON.parse(line);
        });
        const started = lines.find(function isStart(line) {
            return line.type === "video-started";
        });
        const ended = lines.find(function isEnd(line) {
            return line.type === "recording-ended";
        });
        const tracks = typeof video.audioTracks === "object" && video.audioTracks !== null ? video.audioTracks.length : null;
        return { duration: video.duration, width: video.videoWidth, height: video.videoHeight, at: video.currentTime, lasted: (ended.t - started.t) / 1000, tracks: tracks };
    });
    assert.deepEqual([found.width, found.height], [640, 480]);
    assert.ok(Number.isFinite(found.duration) && Math.abs(found.duration - found.lasted) < 0.5, JSON.stringify(found));
    assert.ok(Math.abs(found.at - found.duration / 2) < 0.1, JSON.stringify(found));
});

Then("no video was kept, and the log names none", async function noVideo() {
    const file = await savedFile(this.page);
    const about = file.lines.filter(function isVideo(line) {
        return typeof line.type === "string" && line.type.startsWith("video-");
    });
    assert.deepEqual(about, []);
    assert.equal(await this.page.evaluate(function count() {
        return window.__saved.length;
    }), 1);
});

//=====================
// The video of a recording, on the page of the marks. The video is a
// real one: a drawn picture and a tone, written by the browser's own
// recorder in the page of the scenario, some three and a half seconds
// long. It is made once and kept for the scenarios after it.
//======================
const MADE_UP_VIDEO_NAME = "speech-recording-20270101T102030Z-1.webm";
const SHORT_RECORDING = {
    number: 1, phrase: "Buy Bobby a puppy", startedAt: 5000, lengthMs: 3400,
    repetitions: [{ atMs: 400, openingMs: 400, heights: [0.30, 0.20, 0.25] }, { atMs: 2000, openingMs: 400, heights: [0.28, 0.24, 0.25] }]
};
// The video's own time begins 2 ms after the recording's.
const VIDEO_STARTED_AT = 5002;
let madeUpVideo = null;

async function makeVideo(page) {
    if (madeUpVideo === null) {
        madeUpVideo = await page.evaluate(async function record(lastsMs) {
            const canvas = document.createElement("canvas");
            canvas.width = 320;
            canvas.height = 240;
            const pen = canvas.getContext("2d");
            let drawn = 0;
            const drawing = setInterval(function draw() {
                drawn += 1;
                pen.fillStyle = drawn % 2 === 0 ? "#335577" : "#557733";
                pen.fillRect(0, 0, 320, 240);
                pen.fillStyle = "#ffffff";
                pen.fillRect(drawn * 3 % 300, 100, 20, 40);
            }, 33);
            const sound = new AudioContext();
            const tone = sound.createOscillator();
            const out = sound.createMediaStreamDestination();
            tone.connect(out);
            tone.start();
            const stream = new MediaStream(canvas.captureStream(30).getVideoTracks().concat(out.stream.getAudioTracks()));
            const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8,opus" });
            const parts = [];
            recorder.ondataavailable = function keep(event) {
                parts.push(event.data);
            };
            const stopped = new Promise(function wait(resolve) {
                recorder.onstop = resolve;
            });
            recorder.start();
            await new Promise(function wait(resolve) {
                setTimeout(resolve, lastsMs);
            });
            recorder.stop();
            await stopped;
            clearInterval(drawing);
            tone.stop();
            await sound.close();
            const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
            let binary = "";
            for (let place = 0; place < bytes.length; place += 0x8000) {
                binary += String.fromCharCode.apply(null, bytes.subarray(place, place + 0x8000));
            }
            return { base64: btoa(binary) };
        }, SHORT_RECORDING.lengthMs + 200);
        const bytes = Buffer.from(madeUpVideo.base64, "base64");
        madeUpVideo.bytes = bytes.length;
        madeUpVideo.sha256 = require("node:crypto").createHash("sha256").update(bytes).digest("hex");
    }
    return madeUpVideo;
}

// A file is put into the field of the video as a person would choose it.
async function chooseVideoFile(world, name, base64, type) {
    await world.page.evaluate(function choose(selector, fileName, fileBase64, fileType) {
        const binary = atob(fileBase64);
        const bytes = new Uint8Array(binary.length);
        for (let place = 0; place < binary.length; place += 1) {
            bytes[place] = binary.charCodeAt(place);
        }
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], fileName, { type: fileType }));
        const field = document.querySelector(selector);
        field.files = transfer.files;
        field.dispatchEvent(new Event("change", { bubbles: true }));
    }, selectorOf(world.pageName, "video_input"), name, base64, type);
}

When("I choose a short made-up recording that names its video", async function chooseNamedVideo() {
    const video = await makeVideo(this.page);
    const named = { startedAt: VIDEO_STARTED_AT, file: MADE_UP_VIDEO_NAME, bytes: video.bytes, sha256: video.sha256 };
    await chooseFile(this, MADE_UP_NAME, makeSpeechLog({ recordings: [Object.assign({}, SHORT_RECORDING, { video: named })] }));
});

When("I choose a short made-up recording whose video the log does not name", async function chooseUnnamedVideo() {
    await makeVideo(this.page);
    await chooseFile(this, MADE_UP_NAME, makeSpeechLog({ recordings: [Object.assign({}, SHORT_RECORDING, { video: { startedAt: VIDEO_STARTED_AT } })] }));
});

When("I choose the video of that recording", async function chooseItsVideo() {
    const video = await makeVideo(this.page);
    await chooseVideoFile(this, MADE_UP_VIDEO_NAME, video.base64, "video/webm");
});

// The same video with one byte more at its end: a video that plays, and
// not the file the log names.
When("I choose a video of another recording", async function chooseOtherVideo() {
    const video = await makeVideo(this.page);
    const other = Buffer.concat([Buffer.from(video.base64, "base64"), Buffer.from([0])]).toString("base64");
    await chooseVideoFile(this, "speech-recording-20261231T090000Z-1.webm", other, "video/webm");
});

When("I choose a file that is no video as the video", async function chooseNoVideo() {
    await chooseVideoFile(this, "notes.webm", Buffer.from("a letter to someone").toString("base64"), "video/webm");
});

When("I play repetition {int}", async function playRepetition(number) {
    const selector = inRepetition(this, number, "repetition_play");
    // What the video does from here on is kept, to be looked at after.
    await this.page.evaluate(function listen(playerSelector) {
        const player = document.querySelector(playerSelector);
        window.__played = { began: null, times: [] };
        player.addEventListener("playing", function began() {
            if (window.__played.began === null) {
                window.__played.began = player.currentTime;
            }
        });
        player.addEventListener("timeupdate", function told() {
            window.__played.times.push(player.currentTime);
        });
    }, selectorOf(this.pageName, "player"));
    await this.page.evaluate(function show(wantedSelector) {
        document.querySelector(wantedSelector).scrollIntoView({ block: "center" });
    }, selector);
    await this.page.click(selector);
});

// Where the moving line stands, in seconds of the recording.
async function movingLine(world) {
    const unitsASecond = require(path.resolve(process.cwd(), "frontend", "pages", "speech-marks", "context")).unitsASecond;
    return world.page.evaluate(function read(lineSelector, scale) {
        const line = document.querySelector(lineSelector);
        return { seconds: Number(line.getAttribute("x1")) / scale, shown: line.getAttribute("visibility") === "visible", x2: line.getAttribute("x2"), height: Number(line.getAttribute("y2")) };
    }, selectorOf(world.pageName, "chart_playhead"), unitsASecond);
}

Then("the video played from {float} second(s) of the recording and stopped at {float} second(s), and the moving line with it", async function videoPlayed(from, to) {
    const offset = (VIDEO_STARTED_AT - SHORT_RECORDING.startedAt) / 1000;
    const playerSelector = selectorOf(this.pageName, "player");
    try {
        await this.page.waitForFunction(function stopped(wantedSelector, end) {
            const player = document.querySelector(wantedSelector);
            return window.__played.began !== null && player.paused && player.currentTime >= end - 0.02;
        }, { timeout: 8000 }, playerSelector, to - offset);
    } catch (error) {
        throw new Error("The video did not play to the end of the repetition: " + JSON.stringify(await this.page.evaluate(function read(wantedSelector) {
            const player = document.querySelector(wantedSelector);
            return { played: window.__played, paused: player.paused, at: player.currentTime, ready: player.readyState };
        }, playerSelector)));
    }
    const found = await this.page.evaluate(function read(wantedSelector) {
        const player = document.querySelector(wantedSelector);
        return { began: window.__played.began, at: player.currentTime, ended: player.ended, times: window.__played.times };
    }, playerSelector);
    // It began at the start of the repetition, went through it, and stopped within some hundredths of a second of its end.
    assert.ok(Math.abs(found.began - (from - offset)) < 0.1, JSON.stringify(found));
    assert.ok(found.at - (to - offset) < 0.08, JSON.stringify(found));
    assert.equal(found.ended, false);
    assert.ok(found.times.some(function inside(time) {
        return time > from - offset + 0.2 && time < to - offset - 0.2;
    }), JSON.stringify(found.times));
    const line = await movingLine(this);
    assert.equal(line.shown, true);
    assert.ok(Math.abs(line.seconds - (found.at + offset)) < 0.1, JSON.stringify([line, found.at]));
    assert.ok(line.height > 0 && Number(line.x2) === line.seconds * 200);
});

Then("the video shows the picture of {float} second(s) of the recording, and the moving line stands there", async function videoShows(seconds) {
    const offset = (VIDEO_STARTED_AT - SHORT_RECORDING.startedAt) / 1000;
    const playerSelector = selectorOf(this.pageName, "player");
    const lineSelector = selectorOf(this.pageName, "chart_playhead");
    try {
        await this.page.waitForFunction(function there(wantedSelector, wantedLine, wanted, recordingSeconds) {
            const player = document.querySelector(wantedSelector);
            const line = document.querySelector(wantedLine);
            return player.paused && !player.seeking && Math.abs(player.currentTime - wanted) < 0.001 && Math.abs(Number(line.getAttribute("x1")) / 200 - recordingSeconds) < 0.05;
        }, { timeout: 8000 }, playerSelector, lineSelector, seconds - offset, seconds);
    } catch (error) {
        const found = await this.page.evaluate(function read(wantedSelector) {
            const player = document.querySelector(wantedSelector);
            return { paused: player.paused, at: player.currentTime };
        }, playerSelector);
        throw new Error("The video is not at that picture: " + JSON.stringify([found, await movingLine(this)]));
    }
});

Then("in repetition {int} {string} can be pressed", async function repetitionCanBePressed(number, key) {
    await this.page.waitForFunction(function enabled(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element !== null && element.disabled === false;
    }, { timeout: 8000 }, inRepetition(this, number, key));
});

Then("in repetition {int} {string} cannot be pressed", async function repetitionCannotBePressed(number, key) {
    await this.page.waitForFunction(function disabled(wantedSelector) {
        const element = document.querySelector(wantedSelector);
        return element !== null && element.disabled === true;
    }, { timeout: 8000 }, inRepetition(this, number, key));
});

Then("the saved marks name no video", async function marksNameNoVideo() {
    const file = await savedMarks(this.page);
    assert.equal(file.marks.recording.video, null);
});

Then("the saved marks name the video by its name and the mark of its bytes, and say it was open", async function marksNameVideo() {
    const file = await savedMarks(this.page);
    assert.deepEqual(file.marks.recording.video, { file: MADE_UP_VIDEO_NAME, sha256: madeUpVideo.sha256, startedAtMs: VIDEO_STARTED_AT, open: true });
});
