"use strict";

const elementsRegistryFactory = require("frontend/elements_registry_factory");
const selectors = require("frontend/pages/sensor-check/selectors.json");

module.exports = elementsRegistryFactory(new Map(Object.entries(selectors)));
