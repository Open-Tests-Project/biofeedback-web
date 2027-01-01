"use strict";

const context = require("frontend/pages/paced-breathing/context");
const elements = require("frontend/pages/paced-breathing/elements_registry");
const elementsRegistryFactory = require("frontend/elements_registry_factory");
const selectors = require("frontend/pages/paced-breathing/selectors.json");
const translate = require("frontend/utils/i18n");
const formatValues = require("frontend/src/features/formatValues");
const bytesToHex = require("frontend/src/features/bytesToHex");
const describeBrowser = require("frontend/src/features/describeBrowser");
const checkBrowserService = require("frontend/src/services/checkBrowser");
const connectSensorService = require("frontend/src/services/connectSensor");
const disconnectSensorService = require("frontend/src/services/disconnectSensor");
const dropLateSensorService = require("frontend/src/services/dropLateSensor");
const planBlocks = require("frontend/pages/paced-breathing/src/features/planBlocks");
const blockAt = require("frontend/pages/paced-breathing/src/features/blockAt");
const isNewPhase = require("frontend/pages/paced-breathing/src/features/isNewPhase");
const describePacer = require("frontend/pages/paced-breathing/src/features/describePacer");
const describeParts = require("frontend/pages/paced-breathing/src/features/describeParts");
const describeStrap = require("frontend/pages/paced-breathing/src/features/describeStrap");
const describeSummary = require("frontend/pages/paced-breathing/src/features/describeSummary");
const readBreathing = require("frontend/pages/paced-breathing/src/features/readBreathing");
const describeSessionEntry = require("frontend/pages/paced-breathing/src/features/describeSessionEntry");
const buildSession = require("frontend/pages/paced-breathing/src/features/buildSession");
const describeSessionFile = require("frontend/pages/paced-breathing/src/features/describeSessionFile");
const makeIdService = require("frontend/src/services/makeId");
const saveLogService = require("frontend/pages/paced-breathing/src/services/saveLog");
const saveSessionService = require("frontend/pages/paced-breathing/src/services/saveSession");
const holdScreenService = require("frontend/pages/paced-breathing/src/services/holdScreen");
const releaseScreenService = require("frontend/pages/paced-breathing/src/services/releaseScreen");

//=====================
// The glue of the paced breathing: it listens to the buttons and to the
// strap, draws the session, keeps what happens in the store and in the
// log, and writes the page. What is said, what may be pressed, which block
// the session is in and where the circle is are decided by the features.
//======================

// A line of the page from { textKey, values }. Text is written as text,
// and only when it is another text: the circle is drawn many times a
// second, and a line that is written again is read out again to a person
// who listens to the page.
function writeIn(element, line) {
    const text = translate(context.texts, line.textKey, formatValues(line.values, context.language));
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

function write(name, line) {
    writeIn(elements.get(name), line);
}

// A line that is there only when there is something to say.
function writeOrHide(name, line) {
    elements.get(name).hidden = line === null;
    if (line !== null) {
        write(name, line);
    }
}

//=====================
// The parts of the session, before the start: one line for each block of
// the protocol, made here because a protocol says how many there are.
//======================
function showParts() {
    const said = describeParts({ plan: context.plan });
    write("settings", said.total);
    const list = elements.get("parts");
    list.hidden = said.parts.length === 0;
    list.replaceChildren(...said.parts.map(function item(part) {
        const line = document.createElement("li");
        writeIn(line, part);
        return line;
    }));
}

//=====================
// What was recorded, once a session is over: the lines of the session,
// and a card for each part that was run, made from the view's template.
// It is written once, from what was read of the log when the session
// ended, so that nothing that comes afterwards changes it.
//======================
function showSummary() {
    const summary = describeSummary({ read: context.read });
    write("summary_ended", summary.ended);
    write("summary_lost", summary.lost);
    const names = new Map(Object.entries(selectors));
    elements.get("summary_parts").replaceChildren(...summary.parts.map(function card(part) {
        const section = elements.get("part_template").content.firstElementChild.cloneNode(true);
        section.id = "part-" + part.number;
        const lines = elementsRegistryFactory(names, section);
        const title = lines.get("part_title");
        title.id = "part-" + part.number + "-heading";
        section.setAttribute("aria-labelledby", title.id);
        writeIn(title, part.title);
        writeIn(lines.get("part_ended"), part.ended);
        // A rest shows no breath, so it has no line for them.
        lines.get("part_breaths_line").hidden = part.breaths === null;
        if (part.breaths !== null) {
            writeIn(lines.get("part_breaths"), part.breaths);
        }
        writeIn(lines.get("part_received"), part.received);
        writeIn(lines.get("part_left_out"), part.leftOut);
        writeIn(lines.get("part_sdnn"), part.sdnn);
        writeIn(lines.get("part_rmssd"), part.rmssd);
        writeIn(lines.get("part_pnn50"), part.pnn50);
        writeIn(lines.get("part_clock"), part.clock);
        return section;
    }));
}

function render() {

    const entry = describeSessionEntry({ participant: context.participantTyped, sessionNumber: context.sessionNumberTyped });
    write("session_status", entry);
    elements.get("session_status").dataset.state = entry.state;

    const strap = describeStrap({
        stage: context.stage,
        state: context.connectionState,
        failure: context.failure,
        name: context.facts === null ? (context.device === null ? null : context.device.name || null) : context.facts.name,
        browserReady: context.browserReady,
        protocolReady: context.plan !== null,
        entryReady: entry.canStart
    });
    write("strap_status", strap);
    elements.get("strap_status").dataset.state = strap.state;
    elements.get("connect_button").disabled = !strap.canConnect;
    elements.get("disconnect_button").disabled = !strap.canDisconnect;
    elements.get("start_button").disabled = !strap.canStart;

    // The notice about the browser is there only when something is wrong,
    // and not while the circle is shown.
    const notice = elements.get("browser_notice");
    notice.hidden = context.stage === "breathing" || context.browserState === null || context.browserState.state === "ok";
    if (context.browserState !== null) {
        write("browser_notice", context.browserState);
    }

    // One thing at a time: while a session runs, nothing else is shown.
    elements.get("page_header").hidden = context.stage === "breathing";
    elements.get("page_note").hidden = context.stage === "breathing";
    elements.get("setup").hidden = context.stage !== "setup";
    elements.get("breathing").hidden = context.stage !== "breathing";
    elements.get("done").hidden = context.stage !== "done";

    const file = describeSessionFile({ built: context.built });
    write("summary_session", file);
    elements.get("save_session_button").disabled = !file.canSave;
    elements.get("save_button").disabled = context.log.length === 0;
}

async function letScreenGo() {
    const hold = context.screenHold;
    context.screenHold = null;
    if (hold !== null) {
        await releaseScreenService({ hold: hold });
    }
}

async function keepScreenOn() {
    const held = await holdScreenService();
    context.log.push({ type: "screen", t: performance.now(), kept: held.ok });
    if (!held.ok) {
        return;
    }
    // The breathing may have ended while the browser was asked.
    if (context.stage !== "breathing") {
        await releaseScreenService({ hold: held.data.hold });
        return;
    }
    context.screenHold = held.data.hold;
}

function end(reason) {
    if (context.frame !== null) {
        cancelAnimationFrame(context.frame);
        context.frame = null;
    }
    context.stage = "done";
    context.log.push({ type: "pacer-ended", t: performance.now(), reason: reason });
    // What the log says of this session, read once: the summary and the
    // session file are both taken from it.
    context.read = readBreathing({ entries: context.log, document: context.protocol.document });
    context.built = buildSession({
        read: context.read,
        timeOrigin: performance.timeOrigin,
        protocol: context.protocol,
        app: "biofeedback-web",
        appVersion: context.appVersion,
        userAgent: navigator.userAgent
    });
    showSummary();
    render();
    return letScreenGo();
}

//=====================
// One drawing of the session. The time is read from the page's clock at
// each drawing, never counted up from the drawings: a browser draws when
// it can, and a hidden page is not drawn at all, so a count would fall
// behind the clock the strap's packets are timed with.
//======================
function draw() {
    const now = performance.now();
    const at = blockAt({
        elapsedMs: now - context.startedAt,
        blocks: context.plan.blocks,
        smallestScale: context.smallestScale
    });
    if (at.ended) {
        end("finished");
        return;
    }
    // The log holds the moment each block was first shown, as it does for
    // each breath in and out. A block that went by while the page was out
    // of sight has no line.
    if (at.number !== context.shownBlock) {
        context.shownBlock = at.number;
        context.shown = null;
        context.log.push({ type: "block", t: now, number: at.number, blockId: at.id, kind: at.kind });
    }

    const circle = elements.get("circle");
    if (at.pacer === null) {
        circle.dataset.state = "rest";
    } else {
        if (isNewPhase(context.shown, at.pacer)) {
            context.shown = { breath: at.pacer.breath, phase: at.pacer.phase };
            context.log.push({ type: "phase", t: now, phase: at.pacer.phase, breath: at.pacer.breath, blockId: at.id });
        }
        circle.style.setProperty("--scale", String(at.pacer.scale));
        circle.dataset.state = at.pacer.phase;
    }

    const said = describePacer({ at: at, connectionState: context.connectionState, startedWithStrap: context.startedWithStrap });
    write("word", said.word);
    write("time_left", said.left);
    writeOrHide("part", said.part);
    writeOrHide("rest_hint", said.hint);
    writeOrHide("breathing_notice", said.notice);

    context.frame = requestAnimationFrame(draw);
}

//=====================
// What the strap calls. A packet is kept in the log as it came, and
// nothing is made of it here: the measures are worked out from the log
// when the session is over. The first packet of a block may still bring a
// beat from just before it, which the strap does not tell apart.
//======================
function onPacket(packet) {
    context.log.push({ type: "packet", t: packet.receivedAt, bytes: bytesToHex(packet.bytes) });
}

function onDisconnected(event) {
    context.log.push({ type: "lost", t: event.at });
    context.connection = null;
    context.connectionState = "lost";
    render();
}

// Connects the strap given, or lets the person choose one when none is.
async function connect(device) {

    //=====================
    // Each attempt has its number. When the person gives up (Disconnect
    // while connecting) or starts again, the number moves on, and whatever
    // the old attempt still brings is not this page's business any more.
    //======================
    context.attempt += 1;
    const attempt = context.attempt;
    function current() {
        return context.attempt === attempt;
    }

    context.connectionState = device === null ? "choosing" : "connecting";
    context.failure = null;
    render();

    const result = await connectSensorService({
        device: device,
        onChosen: function onChosen(chosen) {
            if (!current()) {
                return;
            }
            if (device === null) {
                context.facts = null;
            }
            context.device = chosen;
            context.connectionState = "connecting";
            context.log.push({ type: "connecting", t: performance.now(), name: chosen.name || null });
            render();
        },
        onPacket: function packetOfThisAttempt(packet) {
            if (current()) {
                onPacket(packet);
            }
        },
        onDisconnected: function lostInThisAttempt(event) {
            if (current()) {
                onDisconnected(event);
            }
        }
    });

    if (!current()) {
        // The answer came after the person had given up waiting.
        if (result.ok) {
            await dropLateSensorService({
                connection: result.data.connection,
                state: context.connectionState,
                sameDevice: context.device === result.data.device
            });
        }
        return;
    }

    if (result.ok) {
        context.facts = result.data.facts;
        // The connection may have been lost again while the strap was
        // asked about itself: then there is no connection to keep.
        if (context.connectionState === "connecting") {
            context.connection = result.data.connection;
            context.connectionState = "connected";
            context.log.push(Object.assign({ type: "connected", t: performance.now() }, result.data.facts));
        }
    } else {
        context.connectionState = "failed";
        context.failure = result.message;
        context.log.push({ type: "failed", t: performance.now(), reason: result.message });
    }
    render();
}

const callbacks = {
    connect: function connectPressed() {
        // A strap whose connection was lost is connected again without
        // the browser's list.
        return connect(context.connectionState === "lost" ? context.device : null);
    },
    disconnect: async function disconnectPressed() {
        const connection = context.connection;
        // Whatever is still being connected is given up with it.
        context.attempt += 1;
        context.connection = null;
        context.connectionState = "closed";
        context.log.push({ type: "disconnected", t: performance.now() });
        render();
        if (connection !== null) {
            await disconnectSensorService({ connection: connection });
        }
    },
    typed: function typedInAField() {
        context.participantTyped = elements.get("participant_input").value;
        context.sessionNumberTyped = elements.get("session_number_input").value;
        render();
    },
    start: function startPressed() {
        // Whose session this is, as it was typed, and an id for it. With
        // no participant code there is no session, and no id is drawn.
        const entry = describeSessionEntry({ participant: context.participantTyped, sessionNumber: context.sessionNumberTyped }).entry;
        const id = entry === null ? null : makeIdService();
        context.read = null;
        context.built = null;
        context.stage = "breathing";
        context.shownBlock = 0;
        context.shown = null;
        context.startedWithStrap = context.connectionState === "connected";
        context.startedAt = performance.now();
        // The session as it was set, in the log before anything it shows.
        context.log.push({
            type: "pacer-started",
            t: context.startedAt,
            blocks: context.plan.blocks,
            totalMs: context.plan.totalMs,
            shape: "circle",
            motion: "linear",
            smallestScale: context.smallestScale,
            strap: context.startedWithStrap,
            protocolId: context.protocol.document.id,
            protocolVersion: context.protocol.document.version,
            protocolSHA256: context.protocol.fileSHA256,
            participant: entry === null ? null : entry.participant,
            sessionNumber: entry === null ? null : entry.sessionNumber,
            sessionId: id !== null && id.ok ? id.data.id : null
        });
        render();
        draw();
        return keepScreenOn();
    },
    stop: function stopPressed() {
        return end("stopped");
    },
    again: function againPressed() {
        context.stage = "setup";
        context.read = null;
        context.built = null;
        render();
    },
    saveSession: function saveSessionPressed() {
        const result = saveSessionService({ session: context.built.session });
        if (!result.ok) {
            // A session the shared rules refuse is not handed over.
            context.built = { ok: false, reason: "refused" };
            render();
        }
    },
    save: function savePressed() {
        const entries = context.log.length;
        const result = saveLogService({
            openedAt: context.openedAt,
            userAgent: navigator.userAgent,
            appVersion: context.appVersion,
            entries: context.log
        });
        if (result.ok) {
            context.savedEntries = entries;
        }
    },
    //=====================
    // What the page recorded lives in the page: closing or reloading it
    // loses what was not saved. The browser asks the person before it does,
    // in its own words.
    //======================
    leaving: function leavingPage(event) {
        if (context.log.length > context.savedEntries) {
            event.preventDefault();
        }
    },
    //=====================
    // A hidden page is not drawn: the circle the person was following was
    // not there, and the log has to say so. The browser also takes the
    // hold on the screen back when a page is hidden, so it is asked for
    // again when the page is back.
    //======================
    visibility: function visibilityChanged() {
        context.log.push({ type: "visibility", t: performance.now(), state: document.visibilityState });
        if (document.visibilityState === "visible" && context.stage === "breathing" && context.screenHold === null) {
            return keepScreenOn();
        }
        return undefined;
    }
};

module.exports = {
    init: async function init() {

        const handed = JSON.parse(elements.get("client_data").textContent);
        context.language = handed.language;
        context.texts = handed.texts;
        context.appVersion = handed.appVersion;
        // The blocks, their times and the numbers of the rules are the
        // protocol file's.
        context.protocol = handed.protocol;
        const plan = planBlocks({ document: handed.protocol.document });
        context.plan = plan.ok ? plan.data : null;
        // When the page was opened: the zero of every time in the log.
        context.openedAt = new Date(performance.timeOrigin).toISOString();

        elements.get("connect_button").addEventListener("click", callbacks.connect);
        elements.get("disconnect_button").addEventListener("click", callbacks.disconnect);
        elements.get("start_button").addEventListener("click", callbacks.start);
        elements.get("stop_button").addEventListener("click", callbacks.stop);
        elements.get("again_button").addEventListener("click", callbacks.again);
        elements.get("save_button").addEventListener("click", callbacks.save);
        elements.get("save_session_button").addEventListener("click", callbacks.saveSession);
        elements.get("participant_input").addEventListener("input", callbacks.typed);
        elements.get("session_number_input").addEventListener("input", callbacks.typed);
        document.addEventListener("visibilitychange", callbacks.visibility);
        window.addEventListener("beforeunload", callbacks.leaving);
        showParts();
        render();

        const browser = await checkBrowserService();
        // A browser that cannot even be asked is one that cannot do it.
        const abilities = browser.ok ? browser.data : { isSecureContext: true, hasBluetooth: false, bluetoothAvailable: false };
        context.browserState = describeBrowser(abilities);
        context.browserReady = context.browserState.state === "ok";
        render();
    }
};
