"use strict";

const context = require("frontend/pages/sensor-check/context");
const elements = require("frontend/pages/sensor-check/elements_registry");
const translate = require("frontend/utils/i18n");
const formatValues = require("frontend/src/features/formatValues");
const bytesToHex = require("frontend/src/features/bytesToHex");
const parseHeartRatePacket = require("frontend/src/features/parseHeartRatePacket");
const describeBrowser = require("frontend/src/features/describeBrowser");
const checkBrowserService = require("frontend/src/services/checkBrowser");
const newTally = require("frontend/pages/sensor-check/src/features/newTally");
const addPacketToTally = require("frontend/pages/sensor-check/src/features/addPacketToTally");
const summarizeTally = require("frontend/pages/sensor-check/src/features/summarizeTally");
const describeTally = require("frontend/pages/sensor-check/src/features/describeTally");
const addPacketToRuns = require("frontend/src/features/addPacketToRuns");
const endRun = require("frontend/src/features/endRun");
const addPacketToSpans = require("frontend/src/features/addPacketToSpans");
const endSpan = require("frontend/src/features/endSpan");
const beatsAgainstClock = require("frontend/src/features/beatsAgainstClock");
const measureRuns = require("frontend/src/features/measureRuns");
const describeMeasures = require("frontend/pages/sensor-check/src/features/describeMeasures");
const describeLive = require("frontend/pages/sensor-check/src/features/describeLive");
const describeFacts = require("frontend/pages/sensor-check/src/features/describeFacts");
const describeConnection = require("frontend/pages/sensor-check/src/features/describeConnection");
const connectSensorService = require("frontend/src/services/connectSensor");
const disconnectSensorService = require("frontend/src/services/disconnectSensor");
const dropLateSensorService = require("frontend/src/services/dropLateSensor");
const saveLogService = require("frontend/pages/sensor-check/src/services/saveLog");

//=====================
// The glue of the sensor check: it listens to the buttons and to the
// sensor, keeps what happens in the store and in the log, and writes the
// page. What is said and what may be pressed is decided by the features.
//======================

// A line of the page from { textKey, values }. Text is written as text.
function write(name, line) {
    const element = elements.get(name);
    if (element === null) {
        return;
    }
    element.textContent = translate(context.texts, line.textKey, formatValues(line.values, context.language));
}

function render() {

    const connection = describeConnection({
        state: context.connectionState,
        failure: context.failure,
        name: context.facts === null ? (context.device === null ? null : context.device.name || null) : context.facts.name,
        browserReady: context.browserReady,
        hasLog: context.log.length > 0
    });
    write("connection_status", connection);
    elements.get("connection_status").dataset.state = connection.state;
    elements.get("connect_button").disabled = !connection.canConnect;
    elements.get("reconnect_button").disabled = !connection.canReconnect;
    elements.get("disconnect_button").disabled = !connection.canDisconnect;
    elements.get("save_button").disabled = !connection.canSave;

    // The notice about the browser is there only when something is wrong.
    const notice = elements.get("browser_notice");
    notice.hidden = context.browserState === null || context.browserState.state === "ok";
    if (context.browserState !== null) {
        write("browser_notice", context.browserState);
    }

    const facts = describeFacts(context.facts);
    write("device_name", facts.name);
    write("device_manufacturer", facts.manufacturer);
    write("device_model", facts.model);
    write("device_firmware", facts.firmware);
    write("device_battery", facts.battery);

    const live = describeLive(context.lastParsed);
    write("heart_rate", live.heartRate);
    write("contact", live.contact);
    // The intervals are written one after the other in the page's language.
    const listed = live.intervals.list.map(function each(value) {
        return formatValues({ value: value }, context.language).value;
    }).join(" · ");
    write("last_intervals", { textKey: live.intervals.textKey, values: { values: listed } });

    const tally = describeTally({
        summary: summarizeTally(context.tally),
        connectionsLost: context.connectionsLost,
        clock: beatsAgainstClock(context.spans)
    });
    write("count_packets", tally.packets);
    write("count_refused", tally.refused);
    write("count_hidden", tally.hidden);
    write("count_intervals", tally.intervals);
    write("count_lost", tally.lost);
    write("time_between", tally.between);
    write("per_packet", tally.perPacket);
    write("time_covered", tally.covered);

    const measures = describeMeasures({
        measured: measureRuns({
            runs: context.runs,
            share: context.share,
            spreads: context.spreads,
            nearerThan: context.nearerThan
        }),
        share: context.share,
        spreads: context.spreads,
        nearerThan: context.nearerThan
    });
    write("measures_marked", measures.marked);
    write("measures_left_out", measures.leftOut);
    write("measures_sdnn", measures.sdnn);
    write("measures_rmssd", measures.rmssd);
    write("measures_pnn50", measures.pnn50);
    write("measures_from", measures.from);
    write("measures_note", measures.note);
}

//=====================
// What the sensor calls. A packet is kept in the log as it came before
// anything is made of it, so that a packet the page cannot read is still
// in the file.
//======================
function onPacket(packet) {
    context.log.push({ type: "packet", t: packet.receivedAt, bytes: bytesToHex(packet.bytes) });
    const parsed = parseHeartRatePacket(packet.bytes);
    addPacketToTally({ tally: context.tally, receivedAt: packet.receivedAt, parsed: parsed, hidden: document.hidden === true });
    addPacketToRuns({ runs: context.runs, parsed: parsed });
    addPacketToSpans({ spans: context.spans, receivedAt: packet.receivedAt, parsed: parsed });
    if (parsed.ok === true) {
        context.lastParsed = parsed;
    }
    render();
}

function onDisconnected(event) {
    context.log.push({ type: "lost", t: event.at });
    // Beats went by that the page did not get: what comes after a
    // connection made again is another run.
    endRun(context.runs);
    // And the time until it is made again is not held against any beat.
    endSpan(context.spans);
    context.connection = null;
    context.connectionState = "lost";
    context.connectionsLost += 1;
    render();
}

// Connects the sensor given, or lets the person choose one when none is.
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
            //=====================
            // Packets can arrive before the connecting is over (what the
            // sensor tells about itself is asked after it starts sending),
            // so the count starts here. A sensor connected again goes on
            // with the count it had: the silence in between is part of
            // what the check is for.
            //======================
            if (device === null) {
                context.tally = newTally();
                context.runs = [];
                context.spans = [];
                context.lastParsed = null;
                context.facts = null;
                context.connectionsLost = 0;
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
        // The connection may have been lost again while the sensor was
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
        return connect(null);
    },
    reconnect: function reconnectPressed() {
        return connect(context.device);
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
    // Whether the page was in front is part of what the check is for: a
    // browser may slow a page that is hidden.
    visibility: function visibilityChanged() {
        context.log.push({ type: "visibility", t: performance.now(), state: document.visibilityState });
    }
};

module.exports = {
    init: async function init() {

        const handed = JSON.parse(elements.get("client_data").textContent);
        context.language = handed.language;
        context.texts = handed.texts;
        context.appVersion = handed.appVersion;
        // When the page was opened: the zero of every time in the log.
        context.openedAt = new Date(performance.timeOrigin).toISOString();

        elements.get("connect_button").addEventListener("click", callbacks.connect);
        elements.get("reconnect_button").addEventListener("click", callbacks.reconnect);
        elements.get("disconnect_button").addEventListener("click", callbacks.disconnect);
        elements.get("save_button").addEventListener("click", callbacks.save);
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
