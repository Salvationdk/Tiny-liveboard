import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../custom_components/tiny_liveboard/frontend/appc-route.js", import.meta.url), "utf8");

function device(path, { locked = true, visible = true, hasHomeAssistant = true } = {}) {
  const values = new Map(locked ? [["tiny-liveboard.appc-route-lock", "1"]] : []);
  const redirects = [];
  const base = "https://ha.example";
  let address = new URL(path, base);
  const eventHandlers = new Map();
  const intervalHandlers = [];
  const document = {
    visibilityState: visible ? "visible" : "hidden",
    querySelector: () => hasHomeAssistant ? {} : null,
    addEventListener: (name, fn) => eventHandlers.set(name, fn),
  };
  const window = { addEventListener: (name, fn) => eventHandlers.set(name, fn) };
  const location = {
    get href() { return address.href; },
    get pathname() { return address.pathname; },
    replace(path) { redirects.push(path); address = new URL(path, base); },
  };
  const history = { replaceState(_state, _title, url) { address = new URL(url, base); } };
  const localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const context = { window, document, location, history, localStorage, URL, console, setInterval: fn => intervalHandlers.push(fn) };
  runInNewContext(script, context);
  return { redirects, document, navigate(path) { address = new URL(path, base); eventHandlers.get("location-changed")(); }, check: window.__tinyLiveboardRouteGuard, runAgain() { runInNewContext(script, context); }, intervalHandlers };
}

test("a locked APPC can open the dedicated Studio panel without losing its query", () => {
  for (const path of ["/tiny-liveboard-studio", "/tiny-liveboard-studio/", "/tiny-liveboard-studio?studio=1"]) {
    const screen = device(path);
    screen.runAgain();
    assert.deepEqual(screen.redirects, []);
    assert.equal(screen.intervalHandlers.length, 1);
    screen.navigate("/lovelace/0");
    assert.deepEqual(screen.redirects, ["/tiny-liveboard"]);
  }
});

test("APPC lock still redirects ordinary views, not login and onboarding", () => {
  assert.deepEqual(device("/lovelace/0").redirects, ["/tiny-liveboard"]);
  assert.deepEqual(device("/tiny-liveboard-studio-unrelated").redirects, ["/tiny-liveboard"]);
  for (const path of ["/auth/authorize", "/onboarding", "/tiny-liveboard?studio=1", "/tiny-liveboard/wall"]) {
    assert.deepEqual(device(path).redirects, []);
  }
  assert.deepEqual(device("/lovelace/0", { locked: false }).redirects, []);
  assert.deepEqual(device("/lovelace/0", { hasHomeAssistant: false }).redirects, []);
});

test("hidden APPC waits until visible and can still disable its route lock", () => {
  const screen = device("/lovelace/0", { visible: false });
  assert.deepEqual(screen.redirects, []);
  screen.document.visibilityState = "visible";
  screen.check();
  assert.deepEqual(screen.redirects, ["/tiny-liveboard"]);
  assert.deepEqual(device("/lovelace/0?tlb_appc=0").redirects, []);
});
