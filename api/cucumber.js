"use strict";

module.exports = {
    default: {
        paths: ["tests/features/**/*.feature"],
        require: ["tests/hooks.js", "tests/steps_definitions/**/*.js"],
        format: ["progress", "summary"]
    }
};
