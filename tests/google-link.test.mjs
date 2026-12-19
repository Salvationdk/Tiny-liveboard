import test from "node:test";
import assert from "node:assert/strict";
import {googleAccountPanel} from "../custom_components/tiny_liveboard/frontend/google-link.js";

test("Studio asks separately for Google Calendar and renders data as text", async () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.textContent = ""; }
    append(...children) { this.children.push(...children); }
    replaceChildren() { this.children = []; }
    removeAttribute(key) { delete this[key]; }
    setAttribute(key, value) { this[key] = value; }
  }
  globalThis.document = {createElement: tag => new Element(tag)};
  let linked = false;
  const calls = [];
  const panel = googleAccountPanel({async callWS({action}) {
    calls.push(action);
    if (action === "begin_calendar") return {configured: true, pending: true,
      authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?state=test"};
    if (action === "calendar_preview") return {configured: true, linked: true, calendar_linked: true,
      calendar_preview: {items: [{title: "<img src=invalid>", when: "2026-12-20"}]}};
    return {configured: true, linked, calendar_linked: linked, email: "private@example.test"};
  }});
  const get = text => panel.children.find(x => x.textContent === text);
  const check = get("Tjek kontostatus"), grant = get("Godkend læseadgang til Google Kalender");
  const show = get("Se de næste 14 dage"), list = panel.children.find(x => x.tag === "ul");
  assert.ok(show.hidden);
  await check.onclick();
  assert.equal(grant.hidden, false);
  await grant.onclick();
  assert.ok(show.hidden);
  assert.match(panel.children.find(x => x.tag === "a").href, /^https:\/\/accounts\.google\.com\//);
  linked = true;
  await check.onclick();
  assert.equal(show.hidden, false);
  await show.onclick();
  assert.equal(list.children[0].textContent, "2026-12-20: <img src=invalid>");
  assert.deepEqual(calls, ["status", "begin_calendar", "status", "calendar_preview"]);
  await check.onclick();
  assert.equal(list.children.length, 0);
});

test("expired Calendar access offers same-account re-consent without unlinking", async () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.textContent = ""; }
    append(...children) { this.children.push(...children); }
    replaceChildren() { this.children = []; }
    removeAttribute(key) { delete this[key]; }
    setAttribute(key, value) { this[key] = value; }
  }
  globalThis.document = {createElement: tag => new Element(tag)};
  let failure = "google_link";
  const linked = {configured: true, linked: true, calendar_linked: true, email: "private@example.test"};
  const calls = [];
  const panel = googleAccountPanel({async callWS({action}) {
    calls.push(action);
    if (action === "calendar_preview" && failure) throw {code: failure, message: "Forsøg igen senere"};
    if (action === "begin_calendar") return {...linked, pending: true,
      authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?state=test"};
    return {...linked, calendar_preview: {items: []}};
  }});
  const get = text => panel.children.find(x => x.textContent === text);
  const check = get("Tjek kontostatus"), show = get("Se de næste 14 dage");
  const button = get("Godkend læseadgang til Google Kalender");
  await check.onclick();
  await show.onclick();
  assert.equal(show.hidden, false);
  assert.equal(button.hidden, true);
  failure = "google_calendar_reconnect";
  await show.onclick();
  assert.equal(show.hidden, true);
  assert.equal(button.hidden, false);
  assert.equal(button.textContent, "Godkend Google Kalender igen");
  await check.onclick();
  assert.equal(button.hidden, false);
  await button.onclick();
  assert.match(panel.children.find(x => x.tag === "a").href, /^https:\/\/accounts\.google\.com\//);
  assert.deepEqual(calls, ["status", "calendar_preview", "calendar_preview", "status", "begin_calendar"]);
});
