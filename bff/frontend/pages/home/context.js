"use strict";

const contextFactory = require("frontend/context_factory");

//=====================
// What the home page knows. A state is null until its check has answered,
// then { state, textKey, values } as the page's features give it.
//======================
module.exports = contextFactory({
    language: "",
    texts: {},
    apiState: null,
    browserState: null
});
