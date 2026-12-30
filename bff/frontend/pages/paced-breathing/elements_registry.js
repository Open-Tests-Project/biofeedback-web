"use strict";

const elementsRegistryFactory = require("frontend/elements_registry_factory");
const selectors = require("frontend/pages/paced-breathing/selectors.json");

module.exports = elementsRegistryFactory(new Map(Object.entries(selectors)));
