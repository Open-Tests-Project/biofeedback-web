"use strict";

require("frontend/style/tokens.css");
require("frontend/style/base.css");
require("frontend/pages/sensor-check/style.css");

const presentation = require("frontend/pages/sensor-check/presentation");

// The script is loaded with "defer": the page is read when it runs.
presentation.init();
