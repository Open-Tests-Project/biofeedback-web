"use strict";

const contextFactory = require("frontend/context_factory");
const newTally = require("frontend/pages/sensor-check/src/features/newTally");

//=====================
// What the page of the sensor check knows.
// - connectionState: idle, choosing, connecting, connected, lost, closed, failed
// - device: the sensor the person chose (kept after its connection is lost,
//   so that it can be connected again without choosing)
// - lastParsed: the last packet that could be read
// - runs: the times between beats as sent, in runs: a run ends where the
//   connection was lost or a packet could not be read
// - spans: the packets that hold a beat, connection by connection, with
//   when each arrived: what the beats against the clock are taken from
// - share: the share the faults are marked with, in percent, spreads: how
//   many times the spread an interval has to be from the pace around it,
//   and nearerThan: under how many intervals two marks are close. They are
//   the shared rules' own; a study's protocol will name them when there is
//   one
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
    connectionState: "idle",
    failure: null,
    device: null,
    connection: null,
    facts: null,
    lastParsed: null,
    tally: newTally(),
    runs: [],
    spans: [],
    share: 25,
    spreads: 2,
    nearerThan: 7,
    connectionsLost: 0,
    log: [],
    savedEntries: 0,
    attempt: 0
});
