"use strict";

// The server of the pages as a whole, without listening on a port: the
// page, the action, and what is refused.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const process = require("node:process");

const buildServer = require(path.resolve(process.cwd(), "backend", "index"));

const local = { host: "127.0.0.1:4300" };

// A folder that stands in for the build, with or without its list of files.
function publicDir(manifest) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "bff-public-"));
    if (manifest !== null) {
        fs.writeFileSync(path.join(folder, "manifest.json"), JSON.stringify(manifest));
        fs.writeFileSync(path.join(folder, "home_abc.js"), "// script");
        fs.writeFileSync(path.join(folder, "home_abc.css"), "/* style */");
        fs.writeFileSync(path.join(folder, "sensor-check_abc.js"), "// script");
        fs.writeFileSync(path.join(folder, "sensor-check_abc.css"), "/* style */");
        fs.writeFileSync(path.join(folder, "paced-breathing_abc.js"), "// script");
        fs.writeFileSync(path.join(folder, "paced-breathing_abc.css"), "/* style */");
        fs.writeFileSync(path.join(folder, "speech-recording_abc.js"), "// script");
        fs.writeFileSync(path.join(folder, "speech-recording_abc.css"), "/* style */");
        fs.writeFileSync(path.join(folder, "speech-marks_abc.js"), "// script");
        fs.writeFileSync(path.join(folder, "speech-marks_abc.css"), "/* style */");
    }
    return folder;
}

function configWith(changes) {
    return Object.assign({
        IS_PROD: false, HOST: "127.0.0.1", PORT: 0, API_URL: "http://127.0.0.1:1", ALLOWED_HOSTS: [],
        PUBLIC_DIR: publicDir({
            "home.js": "home_abc.js", "home.css": "home_abc.css",
            "sensor-check.js": "sensor-check_abc.js", "sensor-check.css": "sensor-check_abc.css",
            "paced-breathing.js": "paced-breathing_abc.js", "paced-breathing.css": "paced-breathing_abc.css",
            "speech-recording.js": "speech-recording_abc.js", "speech-recording.css": "speech-recording_abc.css",
            "speech-marks.js": "speech-marks_abc.js", "speech-marks.css": "speech-marks_abc.css"
        })
    }, changes);
}

async function withApi(run) {
    const server = http.createServer(function respond(request, response) {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ code: 200, data: { service: "biofeedback-api", version: "1.2.3" } }));
    });
    await new Promise(function listen(resolve) {
        server.listen(0, "127.0.0.1", resolve);
    });
    try {
        await run("http://127.0.0.1:" + server.address().port);
    } finally {
        server.closeAllConnections();
        await new Promise(function close(resolve) {
            server.close(resolve);
        });
    }
}

function action(server, name, more) {
    return server.inject(Object.assign({
        method: "POST", url: "/api/action/" + name,
        headers: Object.assign({ "content-type": "application/json" }, local),
        payload: JSON.stringify({ payload: {} })
    }, more));
}

test("the home page is given in the language asked for, with its script, its style and its texts", async function () {
    const server = await buildServer({ config: configWith({}) });
    const english = await server.inject({ method: "GET", url: "/", headers: local });
    assert.equal(english.statusCode, 200);
    assert.match(english.headers["content-type"], /^text\/html/);
    assert.match(english.body, /<html lang="en">/);
    assert.match(english.body, /<link rel="stylesheet" href="\/public\/home_abc\.css">/);
    assert.match(english.body, /<script src="\/public\/home_abc\.js" defer><\/script>/);
    assert.match(english.body, /<h2 id="state-heading">State of the platform<\/h2>/);
    // No key is left without its text.
    assert.ok(!/\[[a-z_]+\]/.test(english.body));
    const handed = JSON.parse(english.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    assert.equal(handed.language, "en");
    assert.equal(handed.texts.home_api_running, "Runs, version {version}");

    const italian = await server.inject({ method: "GET", url: "/", headers: Object.assign({ "accept-language": "it-IT,it;q=0.9,en;q=0.8" }, local) });
    assert.match(italian.body, /<html lang="it">/);
    assert.match(italian.body, /Stato della piattaforma/);
    const asked = await server.inject({ method: "GET", url: "/?lang=it", headers: local });
    assert.match(asked.body, /<html lang="it">/);
    await server.close();
});

test("the paced breathing is handed its protocol file with the hash of the file's bytes, and the other pages none", async function () {
    const server = await buildServer({ config: configWith({}) });
    function handedBy(page) {
        return JSON.parse(page.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    }
    const page = await server.inject({ method: "GET", url: "/paced-breathing", headers: local });
    assert.equal(page.statusCode, 200);
    const file = path.resolve(process.cwd(), "protocols", "paced-breathing-six.json");
    const bytes = fs.readFileSync(file);
    const handed = handedBy(page);
    assert.deepEqual(handed.protocol.document, JSON.parse(bytes.toString("utf8")));
    assert.equal(handed.protocol.fileSHA256, require("node:crypto").createHash("sha256").update(bytes).digest("hex"));
    assert.match(handed.protocol.fileSHA256, /^[0-9a-f]{64}$/);
    assert.equal(handed.protocol.document.id, "paced-breathing-six");
    // The two fields of the session are there, empty, and the page's two buttons to save.
    assert.match(page.body, /<input type="text" id="participant-input"[^>]*>/);
    assert.match(page.body, /<input type="text" id="session-number-input"[^>]*>/);
    assert.match(page.body, /<button type="button" id="save-session-button" disabled>Save the session<\/button>/);
    for (const address of ["/", "/sensor-check", "/speech-recording", "/speech-marks"]) {
        const other = await server.inject({ method: "GET", url: address, headers: local });
        assert.equal(handedBy(other).protocol, null, address);
    }
    await server.close();
});

test("the page of the sensor check is given with its own script, its texts and the version of the pages", async function () {
    const server = await buildServer({ config: configWith({}) });
    const page = await server.inject({ method: "GET", url: "/sensor-check", headers: local });
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /<script src="\/public\/sensor-check_abc\.js" defer><\/script>/);
    assert.match(page.body, /<link rel="stylesheet" href="\/public\/sensor-check_abc\.css">/);
    assert.match(page.body, /<a href="\/">/);
    assert.ok(!/\[[a-z_]+\]/.test(page.body));
    // Nothing can be pressed before the page's script has looked at the browser.
    assert.equal((page.body.match(/<button /g) || []).length, 4);
    assert.equal((page.body.match(/<button [^>]*disabled>/g) || []).length, 4);
    const handed = JSON.parse(page.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    assert.equal(handed.appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.equal(handed.texts.sensor_connect, "Connect a strap");
    // The home page links to it.
    const home = await server.inject({ method: "GET", url: "/", headers: local });
    assert.match(home.body, /<a id="sensor-check-link" href="\/sensor-check">Check a sensor<\/a>/);
    const italian = await server.inject({ method: "GET", url: "/sensor-check?lang=it", headers: local });
    assert.match(italian.body, /Collega una fascia/);
    await server.close();
});

test("the page of the speech recording is given with its own script and texts, and the camera off", async function () {
    const server = await buildServer({ config: configWith({}) });
    const page = await server.inject({ method: "GET", url: "/speech-recording", headers: local });
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /<script src="\/public\/speech-recording_abc\.js" defer><\/script>/);
    assert.match(page.body, /<link rel="stylesheet" href="\/public\/speech-recording_abc\.css">/);
    assert.match(page.body, /<a href="\/">/);
    assert.ok(!/\[[a-z_]+\]/.test(page.body));
    // Nothing can be pressed before the page's script has looked at the browser.
    assert.equal((page.body.match(/<button /g) || []).length, 6);
    assert.equal((page.body.match(/<button [^>]*disabled>/g) || []).length, 6);
    // Whether the video and the sound are kept is the person's to say, before a recording.
    assert.match(page.body, /<input type="checkbox" id="keep-input" checked>/);
    // What the camera sees is shown without its sound, and is named for who cannot see it.
    assert.match(page.body, /<video class="preview" id="preview" muted playsinline aria-label="What the camera sees"><\/video>/);
    assert.match(page.body, /<input type="text" id="phrase-input" autocomplete="off" maxlength="200">/);
    const handed = JSON.parse(page.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    assert.equal(handed.texts.speech_turn_on, "Turn on");
    assert.equal(handed.protocol, null);
    // The home page links to it.
    const home = await server.inject({ method: "GET", url: "/", headers: local });
    assert.match(home.body, /<a id="speech-recording-link" href="\/speech-recording">Record a phrase<\/a>/);
    const italian = await server.inject({ method: "GET", url: "/speech-recording?lang=it", headers: local });
    assert.match(italian.body, /Registra una frase/);
    await server.close();
});

test("the page of the marks is given with its own script and texts, a file to choose and nothing else to press", async function () {
    const server = await buildServer({ config: configWith({}) });
    const page = await server.inject({ method: "GET", url: "/speech-marks", headers: local });
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /<script src="\/public\/speech-marks_abc\.js" defer><\/script>/);
    assert.match(page.body, /<link rel="stylesheet" href="\/public\/speech-marks_abc\.css">/);
    assert.match(page.body, /<a href="\/">/);
    assert.ok(!/\[[a-z_]+\]/.test(page.body));
    // A file is chosen, and it is sent nowhere: the page has no form and no address to send to.
    assert.match(page.body, /<input type="file" id="file-input" accept="\.jsonl">/);
    assert.ok(!/<form|action=|method=/.test(page.body));
    // Before a file is open nothing can be added or saved; the button of a repetition waits in its template.
    assert.match(page.body, /<button type="button" id="add-button" class="quiet" disabled>Add a repetition<\/button>/);
    assert.match(page.body, /<button type="button" id="save-button" disabled>Save the marks<\/button>/);
    assert.match(page.body, /<select id="recording-select" disabled><\/select>/);
    assert.equal((page.body.match(/<button /g) || []).length, 4);
    // The video of a recording is chosen after the recording, and is shown only once one is open.
    assert.match(page.body, /<input type="file" id="video-input" accept="video\/mp4,video\/webm,\.mp4,\.webm" disabled>/);
    assert.match(page.body, /<video class="player" id="player" controls playsinline hidden aria-label="The video of the recording"><\/video>/);
    // The drawing is named for who cannot see it.
    assert.match(page.body, /<svg class="chart" id="chart" role="img" aria-label="The opening of the lips, how fast it changes, and the loudness of the voice, over the time of the recording"/);
    const handed = JSON.parse(page.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    assert.equal(handed.texts.marks_save, "Save the marks");
    assert.equal(handed.appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.equal(handed.protocol, null);
    // The home page links to it.
    const home = await server.inject({ method: "GET", url: "/", headers: local });
    assert.match(home.body, /<a id="speech-marks-link" href="\/speech-marks">Mark the repetitions<\/a>/);
    const italian = await server.inject({ method: "GET", url: "/speech-marks?lang=it", headers: local });
    assert.match(italian.body, /Segna le ripetizioni/);
    await server.close();
});

test("the page of the paced breathing is given with its own script and texts, and only the circle's stage hidden", async function () {
    const server = await buildServer({ config: configWith({}) });
    const page = await server.inject({ method: "GET", url: "/paced-breathing", headers: local });
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /<script src="\/public\/paced-breathing_abc\.js" defer><\/script>/);
    assert.match(page.body, /<link rel="stylesheet" href="\/public\/paced-breathing_abc\.css">/);
    assert.match(page.body, /<a href="\/">/);
    assert.ok(!/\[[a-z_]+\]/.test(page.body));
    // Nothing of the strap can be pressed, and nothing started, before the
    // page's script has looked at the browser.
    for (const id of ["connect-button", "disconnect-button", "start-button", "save-button"]) {
        assert.match(page.body, new RegExp("<button type=\"button\" id=\"" + id + "\"[^>]* disabled>"), id);
    }
    // The page is read from the top: what to know, then the circle, then what was recorded.
    assert.match(page.body, /<div class="stage" id="setup">/);
    assert.match(page.body, /<div class="breathing" id="breathing" hidden>/);
    assert.match(page.body, /<div class="stage" id="done" hidden>/);
    const handed = JSON.parse(page.body.match(/<script type="application\/json" id="client-data">(.*)<\/script>/)[1]);
    assert.equal(handed.appVersion, require(path.resolve(process.cwd(), "package.json")).version);
    assert.equal(handed.texts.pacer_word_in, "Breathe in");
    // The home page links to it.
    const home = await server.inject({ method: "GET", url: "/", headers: local });
    assert.match(home.body, /<a id="paced-breathing-link" href="\/paced-breathing">Paced breathing<\/a>/);
    const italian = await server.inject({ method: "GET", url: "/paced-breathing?lang=it", headers: local });
    assert.match(italian.body, /<h1>Respiro guidato<\/h1>/);
    await server.close();
});

test("what the build made is served, and nothing outside it", async function () {
    const server = await buildServer({ config: configWith({}) });
    const script = await server.inject({ method: "GET", url: "/public/home_abc.js", headers: local });
    assert.equal(script.statusCode, 200);
    assert.equal(script.body, "// script");
    for (const url of ["/public/../package.json", "/public/%2e%2e/package.json", "/public/..%2fpackage.json", "/package.json", "/public/nothing.js"]) {
        const answer = await server.inject({ method: "GET", url: url, headers: local });
        assert.equal(answer.statusCode, 404, url);
        assert.ok(!answer.body.includes("biofeedback-bff"), url);
    }
    await server.close();
});

test("before the pages are built, the page says how to build them", async function () {
    for (const manifest of [null, {}, { "home.js": "home_abc.js" }]) {
        const server = await buildServer({ config: configWith({ PUBLIC_DIR: publicDir(manifest) }) });
        const answer = await server.inject({ method: "GET", url: "/", headers: local });
        assert.equal(answer.statusCode, 503);
        assert.match(answer.headers["content-type"], /^text\/plain/);
        assert.match(answer.body, /npm run build/);
        await server.close();
    }
});

test("the action that asks the API passes its name and version on", async function () {
    await withApi(async function (apiUrl) {
        const server = await buildServer({ config: configWith({ API_URL: apiUrl }) });
        const answer = await action(server, "getApiHealth", {});
        assert.equal(answer.statusCode, 200);
        assert.deepEqual(answer.json(), { code: 200, data: { service: "biofeedback-api", version: "1.2.3" } });
        assert.equal(answer.headers["cache-control"], "no-store");
        await server.close();
    });
});

test("an API that is not there is told as such, with the server's own answer", async function () {
    const server = await buildServer({ config: configWith({}) });
    const answer = await action(server, "getApiHealth", {});
    assert.equal(answer.statusCode, 502);
    assert.deepEqual(answer.json(), { code: 502, message: "API_NOT_REACHED" });
    await server.close();
});

test("an action that does not exist, or is not written as one, is refused", async function () {
    const server = await buildServer({ config: configWith({}) });
    const unknown = await action(server, "deleteEverything", {});
    assert.equal(unknown.statusCode, 404);
    assert.deepEqual(unknown.json(), { code: 404, message: "UNKNOWN_ACTION" });
    for (const name of ["get-api-health", "x".repeat(65), "getApiHealth%2F..", "1"]) {
        const answer = await action(server, name, {});
        assert.equal(answer.statusCode, 400, name);
    }
    const read = await server.inject({ method: "GET", url: "/api/action/getApiHealth", headers: local });
    assert.equal(read.statusCode, 404);
    await server.close();
});

test("a body that is not the one expected is refused", async function () {
    const server = await buildServer({ config: configWith({}) });
    for (const payload of ["{\"payload\":{},\"apiUrl\":\"http://elsewhere\"}", "{\"payload\":\"text\"}", "[]", "\"text\"", "{not json"]) {
        const answer = await action(server, "getApiHealth", { payload: payload });
        assert.equal(answer.statusCode, 400, payload);
        assert.equal(answer.json().code, 400);
    }
    // A form, as another site's page can send without asking leave.
    const form = await server.inject({ method: "POST", url: "/api/action/getApiHealth", headers: Object.assign({ "content-type": "text/plain" }, local), payload: "{\"payload\":{}}" });
    assert.ok(form.statusCode === 400 || form.statusCode === 415, String(form.statusCode));
    await server.close();
});

test("an action is answered to a page of this server and to no other site", async function () {
    await withApi(async function (apiUrl) {
        const server = await buildServer({ config: configWith({ API_URL: apiUrl }) });
        const allowed = [
            {},
            { origin: "http://127.0.0.1:4300" },
            { origin: "http://127.0.0.1:4300", "sec-fetch-site": "same-origin" },
            { "sec-fetch-site": "same-origin" }
        ];
        for (const headers of allowed) {
            const answer = await action(server, "getApiHealth", { headers: Object.assign({ "content-type": "application/json" }, local, headers) });
            assert.equal(answer.statusCode, 200, JSON.stringify(headers));
        }
        const refused = [
            { origin: "https://attacker.example" },
            { origin: "http://127.0.0.1:9999" },
            { origin: "http://localhost:4300" },
            { origin: "null" },
            { origin: "" },
            { "sec-fetch-site": "cross-site" },
            { "sec-fetch-site": "same-site" },
            { "sec-fetch-site": "none" },
            { origin: "http://127.0.0.1:4300", "sec-fetch-site": "cross-site" }
        ];
        for (const headers of refused) {
            const answer = await action(server, "getApiHealth", { headers: Object.assign({ "content-type": "application/json" }, local, headers) });
            assert.equal(answer.statusCode, 403, JSON.stringify(headers));
            assert.deepEqual(answer.json(), { code: 403, message: "ORIGIN_NOT_ALLOWED" });
        }
        await server.close();
    });
});

test("a request is answered for this computer's names and for the names the settings allow, and for no other", async function () {
    const server = await buildServer({ config: configWith({ ALLOWED_HOSTS: ["lab.example.org"] }) });
    for (const host of ["127.0.0.1", "localhost:4300", "[::1]:4300", "lab.example.org"]) {
        const answer = await server.inject({ method: "GET", url: "/", headers: { host: host } });
        assert.equal(answer.statusCode, 200, host);
    }
    for (const host of ["attacker.example", "127.0.0.1.attacker.example", "localhost.attacker.example:4300"]) {
        for (const url of ["/", "/public/home_abc.js"]) {
            const answer = await server.inject({ method: "GET", url: url, headers: { host: host } });
            assert.equal(answer.statusCode, 403, host + url);
        }
        const asked = await action(server, "getApiHealth", { headers: { "content-type": "application/json", host: host } });
        assert.equal(asked.statusCode, 403, host);
    }
    await server.close();
});

test("a path that does not exist is answered 404", async function () {
    const server = await buildServer({ config: configWith({}) });
    const answer = await server.inject({ method: "GET", url: "/nothing", headers: local });
    assert.equal(answer.statusCode, 404);
    assert.equal(answer.json().code, 404);
    await server.close();
});
