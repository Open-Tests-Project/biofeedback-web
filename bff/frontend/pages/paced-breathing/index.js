"use strict";

require("frontend/style/tokens.css");
require("frontend/style/base.css");
require("frontend/pages/paced-breathing/style.css");

const presentation = require("frontend/pages/paced-breathing/presentation");

// The script is loaded with "defer": the page is read when it runs.
presentation.init();
