import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source = readFileSync(new URL("../custom_components/tiny_liveboard/frontend/diagnostics.js", import.meta.url), "utf8");
const values = new Map();
globalThis.location = {search: ""};
globalThis.sessionStorage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};

test("diagnostics are opt-in and the opt-in survives a reload in the same tab", async () => {
  const initial = await load("initial");
  initial.debugEvent("client", "frontend_import", "failed");
  assert.equal(values.size, 0);
  location.search = "?debug=1";
  const enabled = await load("enabled");
  enabled.debugEvent("client", "frontend_import", "ok");
  location.search = "";
  const reloaded = await load("reload");
  assert.equal(reloaded.diagnosticsEnabled(), true);
  assert.equal(saved().entries.length, 1);
});

test("only safe error and feed summaries are saved and the buffer is bounded", async () => {
  const log = await load("privacy");
  for (let index = 0; index < 190; index++) {
    log.debugEvent("dashboard", "remote_preview", "applied", {index, token: "private-token"});
  }
  log.recordNews("studio", "news_check", {
    items: [{title: "private headline"}],
    status: {"my private feed": {ok: false, error: "HTTP 404", cached_count: 3}}
  });
  const {entries, skipped} = saved();
  assert.equal(entries.length, 180);
  assert.ok(skipped > 0);
  assert.equal(entries.at(-2).result, "partial");
  assert.equal(entries.at(-1).httpStatus, 404);
  assert.doesNotMatch(JSON.stringify(entries), /private|token/);
  assert.equal(log.errorKind({code: "conflict", message: "private URL"}), "conflict");
  assert.equal(log.errorKind({code: "private-token"}), "failed");
});

test("confirmed frames are distinct from a fallback image", async () => {
  const {cameraResult} = await load("camera");
  assert.equal(cameraResult("LIVE · Home Assistant"), "frames_ha");
  assert.equal(cameraResult("LIVE · MSE"), "frames_mse");
  assert.equal(cameraResult("MJPEG · frameopdatering kan ikke bekræftes"), "image_without_verified_frames");
  assert.equal(cameraResult("go2rtc: Videobilledet er stoppet · prøver igen"), "frames_stalled");
});

function load(id) {
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64") + "#" + id);
}
function saved() {
  return JSON.parse(values.get("tiny-liveboard-diagnostics"));
}
