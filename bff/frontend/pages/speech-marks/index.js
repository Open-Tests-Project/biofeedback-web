"use strict";

require("frontend/style/tokens.css");
require("frontend/style/base.css");
require("frontend/pages/speech-marks/style.css");

const presentation = require("frontend/pages/speech-marks/presentation");

// The script is loaded with "defer": the page is read when it runs.
presentation.init();
