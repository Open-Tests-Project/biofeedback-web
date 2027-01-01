"use strict";

const childProcess = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const process = require("node:process");
const puppeteer = require("puppeteer-core");
const { BeforeAll, AfterAll, Before, After, setWorldConstructor, setDefaultTimeout } = require("@cucumber/cucumber");

const buildServer = require(path.resolve(process.cwd(), "backend", "index"));
const config = require(path.resolve(process.cwd(), "config"));

//=====================
// The features open the pages in a real browser, against the real API:
// - the API is started as its own program, as a person starts it, on a port
//   the system chooses;
// - the server of the pages is built here twice: one that knows where the
//   API is, and one that is told a place where nothing answers, for what
//   the page says when the API is not there;
// - the browser is the Chrome already on the computer (puppeteer-core
//   brings none): CHROME_PATH names another one.
// Nothing here meets a server a person has running: no fixed port is used.
//======================
setDefaultTimeout(20000);

const shared = { api: null, apiUrl: null, servers: {}, urls: {}, browser: null };

function startApi() {
    return new Promise(function wait(resolve, reject) {
        const api = childProcess.spawn(process.execPath, ["index.js"], {
            cwd: path.resolve(process.cwd(), "..", "api"),
            env: Object.assign({}, process.env, { HOST: "127.0.0.1", PORT: "0", ALLOWED_HOSTS: "" }),
            stdio: ["ignore", "pipe", "inherit"]
        });
        let said = "";
        api.stdout.on("data", function read(chunk) {
            said += chunk;
            const match = said.match(/listens on (http:\/\/127\.0\.0\.1:\d+)/);
            if (match) {
                resolve({ process: api, url: match[1] });
            }
        });
        api.on("exit", function gone(code) {
            reject(new Error("The API stopped before it listened (code " + code + ")"));
        });
    });
}

// A port nothing listens on: one the system gave and that was left at once.
function unusedPort() {
    return new Promise(function wait(resolve) {
        const probe = net.createServer();
        probe.listen(0, "127.0.0.1", function listening() {
            const port = probe.address().port;
            probe.close(function closed() {
                resolve(port);
            });
        });
    });
}

async function startPages(name, apiUrl) {
    const server = await buildServer({ config: Object.assign({}, config, { HOST: "127.0.0.1", PORT: 0, API_URL: apiUrl, ALLOWED_HOSTS: [] }) });
    await server.listen({ host: "127.0.0.1", port: 0 });
    shared.servers[name] = server;
    shared.urls[name] = "http://127.0.0.1:" + server.server.address().port;
}

BeforeAll(async function startEverything() {
    const api = await startApi();
    shared.api = api.process;
    shared.apiUrl = api.url;
    await startPages("apiRuns", api.url);
    await startPages("apiDoesNotRun", "http://127.0.0.1:" + await unusedPort());

    // On a computer with no graphics card (the one GitHub runs this on)
    // Chrome draws by a program of its own only when told to, and the
    // face tracker needs a picture drawn before it can read it.
    const options = { headless: true, args: process.env.CI ? ["--no-sandbox", "--enable-unsafe-swiftshader"] : [] };
    if (process.env.CHROME_PATH) {
        options.executablePath = process.env.CHROME_PATH;
    } else {
        options.channel = "chrome";
    }
    shared.browser = await puppeteer.launch(options);
});

AfterAll(async function stopEverything() {
    if (shared.browser) {
        await shared.browser.close();
    }
    for (const name of Object.keys(shared.servers)) {
        await shared.servers[name].close();
    }
    if (shared.api) {
        shared.api.removeAllListeners("exit");
        shared.api.kill();
    }
});

setWorldConstructor(function World() {
    this.pagesUrl = null;
    this.language = "en";
    this.page = null;
    this.failures = [];
    this.askedElsewhere = [];
    this.complaints = [];
    this.urlOf = function urlOf(name) {
        return shared.urls[name];
    };
});

//=====================
// Every scenario has a browser of its own, with nothing kept from another,
// and fails when the page's script threw, whatever its steps looked at.
//
// It fails as well when the page asked anything of a computer that is not
// one of the two servers of the pages started here: what a person does on
// these pages stays on their computer, and a package that sends figures
// about its use somewhere (as the face tracker's does from its version
// 1.0.0 on) would be seen here. Addresses that name no computer (data:,
// blob:, about:) are the page's own.
//======================
Before(async function openBrowser() {
    this.context = await shared.browser.createBrowserContext();
    this.page = await this.context.newPage();
    const failures = this.failures;
    this.page.on("pageerror", function keep(error) {
        failures.push(String(error && error.message ? error.message : error));
    });
    // What the browser wrote as an error, kept to be said when the scenario fails.
    const complaints = this.complaints;
    this.page.on("console", function keep(message) {
        if (message.type() === "error" && complaints.length < 10) {
            complaints.push(message.text().slice(0, 300));
        }
    });
    const askedElsewhere = this.askedElsewhere;
    const own = Object.keys(shared.urls).map(function address(name) {
        return shared.urls[name] + "/";
    });
    this.page.on("request", function look(request) {
        const asked = request.url();
        const ours = own.some(function begins(address) {
            return asked.startsWith(address);
        });
        if (!ours && !/^(data|blob|about):/.test(asked)) {
            askedElsewhere.push(asked);
        }
    });
});

//=====================
// A scenario that failed says what the page was saying then, since a step
// tells only what it looked at: the texts the page reads out (its state)
// and what the browser wrote as an error.
//======================
async function sayWhatThePageSaid(world) {
    let saying = [];
    try {
        saying = await world.page.evaluate(function readOut() {
            return Array.from(document.querySelectorAll("[aria-live]")).map(function said(element) {
                return element.textContent.trim();
            }).filter(function notEmpty(text) {
                return text !== "";
            });
        });
    } catch (error) {
        saying = ["(the page could not be read)"];
    }
    console.log("\nWhen the scenario failed the page said: " + JSON.stringify(saying)
        + "; the browser's errors: " + JSON.stringify(world.complaints));
}

After(async function closeBrowser(scenario) {
    if (scenario.result.status === "FAILED") {
        await sayWhatThePageSaid(this);
    }
    await this.context.close();
    if (this.failures.length > 0) {
        throw new Error("The page's script failed: " + this.failures.join("; "));
    }
    if (this.askedElsewhere.length > 0) {
        throw new Error("The page asked another computer: " + this.askedElsewhere.join("; "));
    }
});
