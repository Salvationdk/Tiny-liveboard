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
  const boardIds = [];
  let editor = false;
  let report = config;
  let rejectNext = false;
  const connection = {
    editing: false, generation: 1, connection: { connected: true }, stop() {},
    async selectProfile(profile, apply, boardId) {
      requests.push(profile);
      boardIds.push(boardId);
      if (rejectNext) { rejectNext = false; throw Error("Rejected by test server"); }
      apply({});
    },
  };
  const board = Object.assign(Object.create(proto), {
    ready: true, panelView: true, isConnected: true, registeredDeviceId: "tablet", activeProfile: "Day",
    shadowRoot: { querySelector: () => editor }, baseConfig: config,
    _hass: { config: { time_zone: "Europe/Copenhagen" }, states: {} },
    displayConnection: connection, eventRulesGeneration: 1, cfg: {},
    closeDetailDialogs() {}, applyConfig() {},
    async requestBoardConfig() { return await report; },
  });
  return { board, connection, requests, boardIds, location,
    report(value) { report = value; },
    editor(value) { editor = value; },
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

test("remote delivery uses the fresh authorized model and a confirmed switch on a kiosk", async () => {
  const f = fixture();
  f.board.cfg.kiosk = "yes";
  await f.board.receiveControlSwitch({board_id:id.Night,expected_profile:"Day"},f.connection,1);
  assert.deepEqual(f.requests, ["Night"]);
  assert.deepEqual(f.boardIds, [id.Night]);
  assert.equal(f.board.activeProfile,"Night");
  assert.equal(await f.tick(12000,"on","2026-01-05T08:30:00Z"),"Night");
});

test("remote delivery respects stale profile, revoked board, Live Remote, Studio and a direct link", async () => {
  for (const block of [
    (f,request)=>request.expected_profile="Alert",
    f=>f.report({...config,profiles:{Day:{}}}),
    f=>f.connection.editing=true,
    f=>f.editor(true),
    f=>f.location.search="?board="+id.Day,
  ]) {
    const f=fixture(),request={board_id:id.Night,expected_profile:"Day"};
    block(f,request);
    await f.board.receiveControlSwitch(request,f.connection,1);
    assert.deepEqual(f.requests,[]);
    assert.equal(f.board.activeProfile,"Day");
  }
});

test("a remote request is not queued or replayed after lost connection", async () => {
  const f=fixture(),request={board_id:id.Night,expected_profile:"Day"};
  let resume;
  f.report(new Promise(resolve=>{resume=resolve;}));
  const pending=f.board.receiveControlSwitch(request,f.connection,1);
  await f.board.receiveControlSwitch(request,f.connection,1);
  f.connection.generation++;
  resume(config);
  await pending;
  assert.deepEqual(f.requests,[]);
  assert.equal(f.board.activeProfile,"Day");
});

test("a refused remote client_switch leaves the current layout in place", async () => {
  const f=fixture();
  f.rejectNext();
  await assert.rejects(f.board.receiveControlSwitch({board_id:id.Night,expected_profile:"Day"},f.connection,1));
  assert.equal(f.board.activeProfile,"Day");
  assert.equal(f.board.controlRequest,null);
});
