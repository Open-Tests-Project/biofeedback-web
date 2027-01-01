"use strict";

const contextFactory = require("frontend/context_factory");

//=====================
// What the page of the paced breathing knows.
// - stage: setup (the parts are said and a strap can be connected),
//   breathing (a session runs: a rest or the circle is shown) or done
//   (what was recorded is said)
// - protocol: the protocol file the server handed over, { document,
//   fileSHA256 }
// - plan: what the page runs of it, as planBlocks gives its data: the
//   blocks with when each begins and ends, and the three numbers of the
//   shared rules that leave faults out of the measures; null when the
//   shared rules refuse the file, and then nothing can be started
// - smallestScale: the circle's width at its smallest, as a part of its
//   full width, which is the page's own
// - participantTyped, sessionNumberTyped: the participant code and the
//   session number as they stand in their fields
// - read: the session that was last run, as readBreathing reads it from
//   the log, or null before one is over; built: its session file, as
//   buildSession gives it
// - connectionState: idle, choosing, connecting, connected, lost, closed, failed
// - device: the strap the person chose (kept after its connection is lost,
//   so that it can be connected again without choosing)
// - startedAt: when the session started, on the page's clock
// - startedWithStrap: whether a strap was connected then
// - shownBlock: the number of the block last shown, 0 before any;
//   shown: the breath and phase last shown in it
// - frame: the next drawing the browser was asked for
// - screenHold: the hold on the screen, while there is one
// - log: everything that happened, in order, as the saved file holds it
// - savedEntries: how much of the log is in a file the person saved
// - attempt: the number of the last attempt to connect; an answer to an
//   earlier one comes too late and is dropped
//======================
module.exports = contextFactory({
    language: "",
    texts: {},
    appVersion: "",
    openedAt: "",
    browserReady: false,
    browserState: null,
    stage: "setup",
    protocol: null,
    plan: null,
    smallestScale: 0.3,
    participantTyped: "",
    sessionNumberTyped: "",
    read: null,
    built: null,
    connectionState: "idle",
    failure: null,
    device: null,
    connection: null,
    facts: null,
    startedAt: 0,
    startedWithStrap: false,
    shownBlock: 0,
    shown: null,
    frame: null,
    screenHold: null,
    log: [],
    savedEntries: 0,
    attempt: 0
});
