import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  boardReadModel, selectBoardProfile, resolveProfile, withLayoutDefaults,
} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {
  createRotationClock, visiblePanelProfile,
} from "../custom_components/tiny_liveboard/frontend/rotation-client.js";
import { createPanelEventClient } from "../custom_components/tiny_liveboard/frontend/event-client.js";

const display = readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js", import.meta.url), "utf8");
const id = { Day: "a".repeat(32), Night: "b".repeat(32), Alert: "c".repeat(32), Scheduled: "d".repeat(32) };
const door = "binary_sensor.door";
const config = {
  _liveboard_ids: id,
  profiles: { Day: {}, Night: {}, Alert: {}, Scheduled: {} },
  screens: { hall: "Day" },
  schedules: [{ screen: "hall", profile: "Scheduled", days: [1], start: "09:00", end: "10:00" }],
  rotations: {
    tablet: { enabled: true, entries: [{ boardId: id.Day, seconds: 5 }, { boardId: id.Night, seconds: 5 }] },
  },
  event_rules: {
    tablet: [{ id: "door", enabled: true, entityId: door, fromState: "off", toState: "on",
      boardId: id.Alert, holdMs: 2000, priority: 1 }],
  },
};

// Run the real display methods against the real read model and switching engines.
// Only clock, UI rendering and the HA connection are simulated.
function fixture() {
  let monotonic = 0, wall = new Date("2026-01-05T07:59:59Z");
  const location = { search: "?screen=hall" };
  const doc = { hidden: false };
  const methods = display.slice(display.indexOf("get automaticProfileName(){"), display.indexOf("connectDisplay(){"));
  const proto = new Function(
    "boardReadModel", "selectBoardProfile", "visiblePanelProfile", "createRotationClock",
    "createPanelEventClient", "resolveProfile", "withLayoutDefaults", "location",
    "window", "document", "performance", "hasOwn", "return (class{" + methods + "}).prototype;",
  )(boardReadModel, (m, args) => selectBoardProfile(m, { ...args, now: wall }),
    visiblePanelProfile, createRotationClock, createPanelEventClient, resolveProfile, withLayoutDefaults,
    location, { innerWidth: 1024, innerHeight: 600 }, doc, { now: () => monotonic },
    (obj, key) => Object.prototype.hasOwnProperty.call(obj, key));
  const requests = [];
  let rejectNext = false;
  const connection = {
    editing: false, generation: 1, connection: { connected: true }, stop() {},
    async selectProfile(profile, apply) {
      requests.push(profile);
      if (rejectNext) { rejectNext = false; throw Error("Rejected by test server"); }
      apply({});
    },
  };
  const board = Object.assign(Object.create(proto), {
    ready: true, panelView: true, registeredDeviceId: "tablet", activeProfile: "Day",
    shadowRoot: { querySelector: () => null }, baseConfig: config,
    _hass: { config: { time_zone: "Europe/Copenhagen" }, states: {} },
    displayConnection: connection, eventRulesGeneration: 1, cfg: {},
    closeDetailDialogs() {}, applyConfig() {},
  });
  return { board, connection, requests,
    rejectNext() { rejectNext = true; },
    async tick(ms, state, time) {
      monotonic = ms;
      if (time) wall = new Date(time);
      board._hass.states = { [door]: { state } };
      await board.tickRotation();
      return board.activeProfile;
    },
  };
}

test("actual display: event interrupts rotation, expiry follows the newly active TimeSwitch", async () => {
  const f = fixture();
  assert.equal(await f.tick(0, "off"), "Day");
  assert.equal(await f.tick(5000, "off"), "Night");
  assert.equal(await f.tick(5100, "on"), "Alert");
  assert.equal(await f.tick(6000, "on", "2026-01-05T08:00:00Z"), "Alert");
  assert.equal(await f.tick(7100, "on"), "Scheduled");
  assert.deepEqual(f.requests, ["Night", "Alert", "Scheduled"]);
});

test("actual display: Live Remote and explicit manual choice discard events, rather than queueing them", async () => {
  const f = fixture();
  await f.tick(0, "off");
  f.connection.editing = true;
  assert.equal(await f.tick(5001, "on"), "Day");
  f.connection.editing = false;
  assert.equal(await f.tick(5002, "on"), "Day");
  await f.board.chooseBoard("Night");
  await f.tick(5100, "off");
  assert.equal(await f.tick(5200, "on"), "Night");
  await f.board.chooseBoard(null);
  assert.equal(await f.tick(5300, "on"), "Day");
  assert.deepEqual(f.requests, ["Night", "Day"]);
});

test("actual display: rejected event stays invisible and reconnect requires freshly scoped rules", async () => {
  const f = fixture();
  await f.tick(0, "off");
  f.rejectNext();
  assert.equal(await f.tick(50, "on"), "Day");
  assert.equal(await f.tick(100, "on"), "Day");
  f.connection.generation++;
  // Reconnected transport but only the old configuration is present.
  await f.tick(150, "off");
  assert.equal(await f.tick(200, "on"), "Day");
  f.board.eventRulesGeneration = f.connection.generation;
  assert.equal(await f.tick(250, "on"), "Day");
  await f.tick(300, "off");
  assert.equal(await f.tick(350, "on"), "Alert");
  assert.deepEqual(f.requests, ["Alert", "Alert"]);
});
