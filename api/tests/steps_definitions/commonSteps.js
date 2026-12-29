"use strict";

const assert = require("node:assert/strict");
const { When, Then } = require("@cucumber/cucumber");

When("I send GET to {string}", async function sendGet(route) {
    const response = await fetch(this.apiUrl() + route);
    this.answer = { status: response.status, body: await response.json() };
});

Then("the answer has the status {int}", function hasStatus(status) {
    assert.equal(this.answer.status, status);
});

Then("the answer's code is {int}", function hasCode(code) {
    assert.equal(this.answer.body.code, code);
});

Then("the answer's data has {string} equal to {string}", function dataEquals(key, value) {
    assert.equal(this.answer.body.data[key], value);
});

Then("the answer's data has a {string}", function dataHas(key) {
    assert.equal(typeof this.answer.body.data[key], "string");
    assert.notEqual(this.answer.body.data[key], "");
});
