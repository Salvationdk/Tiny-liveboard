import test from "node:test";
import assert from "node:assert/strict";
import {eventRuleRequest} from "../custom_components/tiny_liveboard/frontend/event-studio.js";

const device="d".repeat(32);
const rule={id:"door",enabled:false,entityId:"binary_sensor.door",fromState:"",
  toState:"on",boardId:"board-a",priority:0,holdMs:15000};

test("EventSwitch sends a revisioned, device-scoped request without optional blank state",()=>{
  const {fromState,...serialized}=rule;
  assert.deepEqual(eventRuleRequest(device,[rule],6,["door"]),{
    type:"tiny_liveboard/set_device_event_rules",device,expected_revision:6,
    replace_ids:["door"],rules:[serialized],
  });
});

test("empty explicit draft still identifies exactly which visible rule was removed",()=>{
  assert.deepEqual(eventRuleRequest(device,[],4,["door"]).replace_ids,["door"]);
  assert.throws(()=>eventRuleRequest(device,[],4,["door","door"]));
});

test("invalid security-independent form values fail before the WS call",()=>{
  for(const diff of [{entityId:"not an entity"},{priority:101},{priority:NaN},
    {holdMs:999},{holdMs:3600001},{toState:"unavailable"},{toState:""},{id:undefined}]){
    assert.throws(()=>eventRuleRequest(device,[{...rule,...diff}],6));
  }
  assert.throws(()=>eventRuleRequest(device,[rule,rule],6));
  assert.throws(()=>eventRuleRequest("",[rule],6));
});

test("Chromium: edit, save, reject conflict and remove only the observed rule",{
  skip: !process.env.TLB_CHROMIUM && "Set TLB_CHROMIUM to a Chromium executable",
},async()=>{
  const {createServer}=await import("node:http");
  const {readFile}=await import("node:fs/promises");
  const {createRequire}=await import("node:module");
  const require=createRequire(import.meta.url);
  const {chromium}=require(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const module=await readFile(new URL("../custom_components/tiny_liveboard/frontend/event-studio.js",import.meta.url));
  const html=`<!doctype html><meta charset="utf-8"><script type="module">
    import {eventStudio} from "/event-studio.js";
    window.calls=[];window.conflict=false;
    const screen="${device}";
    let revision=4;
    const widget=eventStudio({blocked:()=>false,save:async req=>{
      window.calls.push(req);
      if(window.conflict)throw Error("Konfigurationen er ændret");
      return {_revision:++revision,event_rules:{[screen]:req.rules}};
    }});
    document.body.append(widget.element);
    widget.refresh(screen,{_revision:revision},[{id:"board-a",title:"A"}]);
  </script>`;
  const server=createServer((req,res)=>{
    if(req.url==="/event-studio.js")res.writeHead(200,{"Content-Type":"text/javascript"}).end(module);
    else if(req.url==="/")res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(html);
    else res.writeHead(404).end();
  });
  let browser;
  try{
    await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
    browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(5000);
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.getByRole("button",{name:"Tilføj hændelsesregel"}).click();
    await page.getByLabel("HA-entitet").fill("binary_sensor.door");
    await page.getByLabel("Aktiv",{exact:true}).check();
    await page.getByRole("button",{name:"Gem hændelsesregler"}).click();
    await page.getByText("Hændelsesregler gemt.",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.calls[0].expected_revision),4);
    await page.getByLabel("Sekunder").fill("18");
    await page.evaluate(()=>{window.conflict=true;});
    await page.getByRole("button",{name:"Gem hændelsesregler"}).click();
    await page.getByText("Konfigurationen er ændret",{exact:true}).waitFor();
    assert.equal(await page.getByLabel("Sekunder").inputValue(),"18");
    await page.evaluate(()=>{window.conflict=false;});
    await page.getByRole("button",{name:"Fjern regel 1"}).click();
    await page.getByRole("button",{name:"Gem hændelsesregler"}).click();
    await page.getByText("Hændelsesregler gemt.",{exact:true}).waitFor();
    const calls=await page.evaluate(()=>window.calls);
    assert.deepEqual(calls[2].replace_ids,[calls[0].rules[0].id]);
    assert.deepEqual(calls[2].rules,[]);
    assert.equal(calls[2].expected_revision,5);
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();server.closeAllConnections();server.close();}
});
