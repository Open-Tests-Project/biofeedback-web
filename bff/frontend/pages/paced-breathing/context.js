"use strict";

const contextFactory = require("frontend/context_factory");

//=====================
// What the page of the paced breathing knows.
// - stage: setup (the pace is said and a strap can be connected),
//   breathing (the circle is shown) or done (what was recorded is said)
// - protocol: the protocol file the server handed over, { document,
//   fileSHA256 }; protocolReady: whether this page can run it (one paced
//   block); blockId: the id of that block
// - inMs, outMs, totalMs: the time breathing in, the time breathing out
//   and the whole time, in milliseconds, as the protocol file says them.
//   smallestScale: the circle's width at its smallest, as a part of its
//   full width, which is the page's own
// - share, spreads, nearerThan: the numbers of the shared rules that leave
//   faults out of the measures, as the protocol file says them
// - participantTyped, sessionNumberTyped: the participant code and the
//   session number as they stand in their fields
// - built: the session file of the breathing that was last shown, as
//   buildSession gives it, or null before one is over
// - connectionState: idle, choosing, connecting, connected, lost, closed, failed
// - device: the strap the person chose (kept after its connection is lost,
//   so that it can be connected again without choosing)
// - runs: the times between beats received while the circle was shown, as
//   sent, in runs: a run ends where the connection was lost or a packet
//   could not be read
// - spans: the packets received while the circle was shown that hold a
//   beat, connection by connection, with when each arrived: what the beats
//   against the clock are taken from
// - startedAt: when the breathing started, on the page's clock
// - startedWithStrap: whether a strap was connected then
// - shown: the breath and phase last shown; breathsShown: how many breaths
//   in were shown
// - endedBy: finished or stopped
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
    protocolReady: false,
    blockId: null,
    inMs: null,
    outMs: null,
    totalMs: null,
    smallestScale: 0.3,
    share: null,
    spreads: null,
    nearerThan: null,
    participantTyped: "",
    sessionNumberTyped: "",
    built: null,
    connectionState: "idle",
    failure: null,
    device: null,
    connection: null,
    facts: null,
    runs: [],
    spans: [],
    connectionsLost: 0,
    startedAt: 0,
    startedWithStrap: false,
    shown: null,
    breathsShown: 0,
    endedBy: null,
    frame: null,
    screenHold: null,
    log: [],
    savedEntries: 0,
    attempt: 0
});
