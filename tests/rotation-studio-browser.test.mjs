import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";

const chromium = process.env.TLB_CHROMIUM;
const require = createRequire(import.meta.url);
const frontend = new URL("../custom_components/tiny_liveboard/frontend/", import.meta.url);

const page = `<!doctype html><meta charset="utf-8"><title>Rotation Studio smoke</title>
<main id="mount"></main><pre id="report"></pre>
<script type="module">
import {rotationStudio} from "/modules/rotation-studio.js";
const report = document.querySelector("#report");
const assert = (condition, name) => { if (!condition) throw Error(name); };
const frame = () => new Promise(resolve => setTimeout(resolve, 0));
const initial = {enabled:true,entries:[{boardId:"a",seconds:5},{boardId:"b",seconds:10}]};
const choices = [{id:"a",title:"A"},{id:"b",title:"B"}];
let config = {_revision:4,rotations:{d1:initial,d2:{enabled:true,entries:[...initial.entries].reverse()}}};
let blocked = false, fail = false, calls = [];
const widget = rotationStudio({
  blocked: () => blocked,
  save: async (device, plan, revision) => {
    calls.push({device,plan,revision});
    if (fail) throw Error("Konfigurationen er ændret");
    assert(revision === config._revision, "incorrect revision");
    config = {...config,_revision:revision+1,rotations:{...config.rotations,[device]:plan}};
    return config;
  }
});
document.querySelector("#mount").append(widget.element);
const select = i => widget.element.querySelector('[aria-label="LiveBoard '+i+'"]');
const seconds = () => widget.element.querySelector('[aria-label="Sekunder 1"]');
const info = () => widget.element.querySelector('[role="status"]').textContent;
const edit = n => {seconds().value = n; seconds().dispatchEvent(new Event("input",{bubbles:true}));};
const save = async () => {
  [...widget.element.querySelectorAll("button")].find(b => b.textContent === "Gem rotation").click();
  await frame();
};
try {
  widget.refresh("d1",config,choices);
  edit(8);
  assert(calls.length === 0 && config.rotations.d1.entries[0].seconds === 5,"draft must not save");
  await save();
  assert(calls[0].device === "d1" && calls[0].revision === 4 && calls[0].plan.entries[0].seconds === 8,"first save");
  edit(9); await save();
  assert(calls[1].revision === 5 && config.rotations.d1.entries[0].seconds === 9,"second save uses fresh revision");
  edit(4); await save();
  assert(calls.length === 2 && info() === "Kontrollér rotationsplanen.","invalid input is local");
  edit(11); blocked = true; await save();
  assert(calls.length === 2,"active Live Remote prevents save");
  blocked = false; fail = true; await save();
  assert(calls.length === 3 && seconds().value === "11" && config.rotations.d1.entries[0].seconds === 9 && info().includes("ændret"),"failed save retains draft");
  widget.refresh("d2",config,choices);
  assert(select(1).value === "b" && seconds().value === "10","separate screen loads own plan");
  widget.refresh("d1",config,choices);
  assert(select(1).value === "a" && seconds().value === "9","return loads persisted plan, not foreign draft");
  widget.refresh("",config,choices);
  assert(widget.element.hidden,"no target hides the widget");
  report.textContent = "TLB_BROWSER_PASS";
} catch (error) {
  report.textContent = "TLB_BROWSER_FAIL " + error.stack;
}
</script>`;

for (const [width, height] of [[390,844],[1024,600],[1280,800],[1920,1080]]) {
  test(`Studio rotation browser smoke ${width}×${height}`, {skip: !chromium && "Set TLB_CHROMIUM to a Chromium executable"}, async () => {
    const server = createServer(async (req,res) => {
      const url = new URL(req.url,"http://127.0.0.1");
      if (url.pathname === "/") {
        res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
        res.end(page);
      } else if (/^\/modules\/rotation-(studio|editor)\.js$/.test(url.pathname)) {
        res.writeHead(200, {"Content-Type":"text/javascript; charset=utf-8"});
        res.end(await readFile(new URL(url.pathname.split("/").at(-1),frontend)));
      } else {res.writeHead(404);res.end();}
    });
    let browser;
    try {
      await new Promise((resolve,reject) => {server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
      const {port} = server.address();
      const {chromium: driver} = require(process.env.TLB_PLAYWRIGHT || "playwright-core");
      browser = await driver.launch({executablePath:chromium, headless:true});
      const tab = await browser.newPage({viewport:{width,height}, isMobile:width===390, hasTouch:width===390});
      const pageErrors = [];
      tab.on("pageerror", error => pageErrors.push(error.message));
      await tab.goto(`http://127.0.0.1:${port}/`);
      await tab.waitForFunction(() => document.querySelector("#report")?.textContent?.startsWith("TLB_BROWSER_"), null, {timeout: 5000});
      assert.equal(await tab.locator("#report").textContent(),"TLB_BROWSER_PASS");
      assert.deepEqual(pageErrors, []);
    } finally {
      await browser?.close();
      server.closeAllConnections();
      server.close();
    }
  });
}
