"use strict";

const loudness = require("frontend/drivers/loudness");

// Job: what ties the count of samples to the page's clock, now.
module.exports = function readMeterClockJob(meter) {
    return loudness.readClock(meter);
};
