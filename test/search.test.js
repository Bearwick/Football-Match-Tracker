"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

function setup() {
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        value: selector === "#competition" ? "eng.1" : "",
        textContent: "",
        innerHTML: "",
        hidden: false,
        handlers: {},
        addEventListener(type, handler) { this.handlers[type] = handler; },
        add(option) { if (!this.value) this.value = option.value; },
        dispatch(type) { this.handlers[type]({ preventDefault() {} }); }
      });
    }
    return elements.get(selector);
  }
  const requests = [];
  const document = { querySelector: element, addEventListener() {} };
  const context = {
    document,
    localStorage: { getItem: () => null, setItem() {} },
    Option: function (text, value) { this.value = value; },
    fetch: (url) => new Promise((resolve, reject) => requests.push({ url, resolve, reject })),
    URL, Date, Intl, String, Number, Array, Set, JSON
  };
  vm.runInNewContext(readFileSync(join(__dirname, "..", "app.js"), "utf8"), context);
  return { element, requests };
}

function response(home, away) {
  return {
    ok: true,
    json: async () => ({ events: [{
      id: "1",
      date: "2020-01-01T12:00Z",
      status: { type: { completed: true } },
      competitions: [{ competitors: [
        { homeAway: "home", team: { displayName: home }, score: "2" },
        { homeAway: "away", team: { displayName: away }, score: "1" }
      ] }]
    }] })
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("typing a team loads fixtures and keeps the latest filter when submitting", async () => {
  const { element, requests } = setup();
  const filter = element("#filter");
  filter.value = "Ar";
  filter.dispatch("input");
  filter.value = "Arsenal";
  filter.dispatch("input");
  assert.equal(requests.length, 1);
  requests[0].resolve(response("Arsenal", "Chelsea"));
  await flush();
  assert.match(element("#results").innerHTML, /Arsenal vs Chelsea/);
  assert.equal(element("#results-count").textContent, "(1)");

  element("#search-form").dispatch("submit");
  assert.equal(filter.value, "Arsenal");
  requests[1].resolve(response("Liverpool", "Chelsea"));
  await flush();
  assert.equal(element("#results").innerHTML, "");
  assert.equal(element("#results-message").textContent, "No matches found for that team.");
});

test("changing competition loads new results and ignores older responses", async () => {
  const { element, requests } = setup();
  element("#filter").value = "Arsenal";
  element("#filter").dispatch("input");
  element("#competition").value = "eng.fa";
  element("#competition").dispatch("change");
  assert.equal(requests.length, 2);
  assert.match(String(requests[1].url), /eng\.fa/);
  requests[1].resolve(response("Arsenal", "Chelsea"));
  await flush();
  requests[0].resolve(response("Arsenal", "Liverpool"));
  await flush();
  assert.match(element("#results").innerHTML, /Arsenal vs Chelsea/);
  assert.doesNotMatch(element("#results").innerHTML, /Liverpool/);
});

test("failed searches show an error and can be retried", async () => {
  const { element, requests } = setup();
  element("#filter").value = "Arsenal";
  element("#filter").dispatch("input");
  requests[0].reject(new Error("network error"));
  await flush();
  assert.match(element("#results-message").textContent, /couldn't load matches/);
  element("#search-form").dispatch("submit");
  requests[1].resolve(response("Arsenal", "Chelsea"));
  await flush();
  assert.match(element("#results").innerHTML, /Arsenal vs Chelsea/);
});
