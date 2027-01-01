"use strict";

const context = require("frontend/pages/paced-breathing/context");
const elements = require("frontend/pages/paced-breathing/elements_registry");
const translate = require("frontend/utils/i18n");
const formatValues = require("frontend/src/features/formatValues");
const bytesToHex = require("frontend/src/features/bytesToHex");
const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const describeBrowser = require("frontend/src/features/describeBrowser");
const addPacketToRuns = require("frontend/src/features/addPacketToRuns");
const endRun = require("frontend/src/features/endRun");
const addPacketToSpans = require("frontend/src/features/addPacketToSpans");
const endSpan = require("frontend/src/features/endSpan");
const beatsAgainstClock = require("frontend/src/features/beatsAgainstClock");
const measureRuns = require("frontend/src/features/measureRuns");
const checkBrowserService = require("frontend/src/services/checkBrowser");
const connectSensorService = require("frontend/src/services/connectSensor");
const disconnectSensorService = require("frontend/src/services/disconnectSensor");
const dropLateSensorService = require("frontend/src/services/dropLateSensor");
const pacerAt = require("frontend/pages/paced-breathing/src/features/pacerAt");
const isNewPhase = require("frontend/pages/paced-breathing/src/features/isNewPhase");
const describePacer = require("frontend/pages/paced-breathing/src/features/describePacer");
const describeSettings = require("frontend/pages/paced-breathing/src/features/describeSettings");
const describeStrap = require("frontend/pages/paced-breathing/src/features/describeStrap");
const describeSummary = require("frontend/pages/paced-breathing/src/features/describeSummary");
const planPacedBlock = require("frontend/pages/paced-breathing/src/features/planPacedBlock");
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
// strap, draws the circle, keeps what happens in the store and in the log,
// and writes the page. What is said, what may be pressed and where the
// circle is are decided by the features.
//======================

// A line of the page from { textKey, values }. Text is written as text,
// and only when it is another text: the circle is drawn many times a
// second, and a line that is written again is read out again to a person
// who listens to the page.
function write(name, line) {
    const element = elements.get(name);
    const text = translate(context.texts, line.textKey, formatValues(line.values, context.language));
    if (element.textContent !== text) {
        element.textContent = text;
    }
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
        protocolReady: context.protocolReady,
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

    write("settings", describeSettings({
        ready: context.protocolReady,
        inMs: context.inMs,
        outMs: context.outMs,
        totalMs: context.totalMs
    }));

    // One thing at a time: while the circle is shown, nothing else is.
    elements.get("page_header").hidden = context.stage === "breathing";
    elements.get("page_note").hidden = context.stage === "breathing";
    elements.get("setup").hidden = context.stage !== "setup";
    elements.get("breathing").hidden = context.stage !== "breathing";
    elements.get("done").hidden = context.stage !== "done";

    if (context.stage === "done") {
        const summary = describeSummary({
            endedBy: context.endedBy,
            breathsShown: context.breathsShown,
            connectionsLost: context.connectionsLost,
            measured: measureRuns({
                runs: context.runs,
                share: context.share,
                spreads: context.spreads,
                nearerThan: context.nearerThan
            }),
            clock: beatsAgainstClock(context.spans)
        });
        write("summary_ended", summary.ended);
        write("summary_breaths", summary.breaths);
        write("summary_received", summary.received);
        write("summary_left_out", summary.leftOut);
        write("summary_sdnn", summary.sdnn);
        write("summary_rmssd", summary.rmssd);
        write("summary_pnn50", summary.pnn50);
        write("summary_clock", summary.clock);
        write("summary_lost", summary.lost);
    }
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
    context.endedBy = reason;
    context.log.push({ type: "pacer-ended", t: performance.now(), reason: reason });
    // The session file of this breathing, made once, from the log.
    context.built = buildSession({
        entries: context.log,
        timeOrigin: performance.timeOrigin,
        protocol: context.protocol,
        app: "biofeedback-web",
        appVersion: context.appVersion,
        userAgent: navigator.userAgent
    });
    render();
    return letScreenGo();
}

//=====================
// One drawing of the circle. The time is read from the page's clock at
// each drawing, never counted up from the drawings: a browser draws when
// it can, and a hidden page is not drawn at all, so a count would fall
// behind the clock the strap's packets are timed with.
//======================
function draw() {
    const now = performance.now();
    const at = pacerAt({
        elapsedMs: now - context.startedAt,
        inMs: context.inMs,
        outMs: context.outMs,
        totalMs: context.totalMs,
        smallestScale: context.smallestScale
    });
    if (at.ended) {
        end("finished");
        return;
    }
    if (isNewPhase(context.shown, at)) {
        context.shown = { breath: at.breath, phase: at.phase };
        if (at.phase === "in") {
            context.breathsShown += 1;
        }
        context.log.push({ type: "phase", t: now, phase: at.phase, breath: at.breath });
    }

    const circle = elements.get("circle");
    circle.style.setProperty("--scale", String(at.scale));
    circle.dataset.state = at.phase;

    const said = describePacer({ at: at, connectionState: context.connectionState, startedWithStrap: context.startedWithStrap });
    write("word", said.word);
    write("time_left", said.left);
    const notice = elements.get("breathing_notice");
    notice.hidden = said.notice === null;
    if (said.notice !== null) {
        write("breathing_notice", said.notice);
    }

    context.frame = requestAnimationFrame(draw);
}

//=====================
// What the strap calls. A packet is kept in the log as it came before
// anything is made of it. The measures are of what arrived while the
// circle was shown; the first packet after the start may still bring a
// beat from just before it, which the strap does not tell apart.
//======================
function onPacket(packet) {
    context.log.push({ type: "packet", t: packet.receivedAt, bytes: bytesToHex(packet.bytes) });
    if (context.stage === "breathing") {
        const parsed = parseHeartRatePacket(packet.bytes);
        addPacketToRuns({ runs: context.runs, parsed: parsed });
        addPacketToSpans({ spans: context.spans, receivedAt: packet.receivedAt, parsed: parsed });
    }
}

function onDisconnected(event) {
    context.log.push({ type: "lost", t: event.at });
    if (context.stage === "breathing") {
        // Beats went by that the page did not get.
        endRun(context.runs);
        endSpan(context.spans);
        context.connectionsLost += 1;
    }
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
        context.built = null;
        context.stage = "breathing";
        context.runs = [];
        context.spans = [];
        context.connectionsLost = 0;
        context.shown = null;
        context.breathsShown = 0;
        context.endedBy = null;
        context.startedWithStrap = context.connectionState === "connected";
        context.startedAt = performance.now();
        // The pacer as it was set, in the log before anything it shows.
        context.log.push({
            type: "pacer-started",
            t: context.startedAt,
            inMs: context.inMs,
            outMs: context.outMs,
            totalMs: context.totalMs,
            shape: "circle",
            motion: "linear",
            smallestScale: context.smallestScale,
            strap: context.startedWithStrap,
            blockId: context.blockId,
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
        // The pace and the numbers of the rules are the protocol file's.
        context.protocol = handed.protocol;
        const plan = planPacedBlock({ document: handed.protocol.document });
        context.protocolReady = plan.ok;
        if (plan.ok) {
            context.blockId = plan.data.blockId;
            context.inMs = plan.data.inMs;
            context.outMs = plan.data.outMs;
            context.totalMs = plan.data.totalMs;
            context.share = plan.data.share;
            context.spreads = plan.data.spreads;
            context.nearerThan = plan.data.nearerThan;
        }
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
        render();

        const browser = await checkBrowserService();
        // A browser that cannot even be asked is one that cannot do it.
        const abilities = browser.ok ? browser.data : { isSecureContext: true, hasBluetooth: false, bluetoothAvailable: false };
        context.browserState = describeBrowser(abilities);
        context.browserReady = context.browserState.state === "ok";
        render();
    }
};
