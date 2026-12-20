import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

const frontend=new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);
test("calendar on the wall: views, navigation, writable choices, failed reads and same write retry",
  {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1024,height:690}});
  await page.clock.setFixedTime(new Date("2026-12-24T11:00:00Z"));
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(!url.pathname.endsWith(".js"))return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
    return readFile(new URL(url.pathname.slice(1),frontend)).then(body=>route.fulfill({contentType:"text/javascript",body}));
  });
  await page.goto("https://calendar.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const connection=new EventTarget();
    connection.connected=true;
    connection.subscribeMessage=async (listener,{type,profile})=>{
      if(type.endsWith("client_watch"))listener({saved:{},profile,editing:false});
      return ()=>{};
    };
    const panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    window.calls=[];window.readOnly=true;window.failReads=false;
    const saved=new Set();
    const day={startDay:"2026-12-25",endDay:"2026-12-25",allDay:true,
      when:Date.parse("2026-12-25T00:00:00+01:00")/1000,until:Date.parse("2026-12-26T00:00:00+01:00")/1000};
    panel.hass={connection,user:{is_admin:false,id:"ordinary"},config:{time_zone:"Europe/Copenhagen"},
      states:{"calendar.family":{attributes:{friendly_name:"Familie"}}},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type.endsWith("/get"))return {widgets:[{kind:"calendar",title:"Kalender",x:10,y:15,w:45,h:40,z:2}]};
        if(msg.type.endsWith("/calendar")){
          if(window.failReads)throw Error("offline");
          return {items:[{...day,title:"Juledag",entity:"",holiday:true},{...day,title:"Fødselsdag",entity:"calendar.family"}],
            writable:window.readOnly?[]:[{id:"calendar.family",name:"Familie"}],preferred:"calendar.family",unavailable:false};
        }
        if(msg.type.endsWith("/calendar_create")){
          if(saved.has(msg.request_id)){
            if(msg.check_only!==true)throw Error("must query only");
            return null;
          }
          saved.add(msg.request_id);
          throw Error("simulated lost response after saving");
        }
        return [];
      }};
  });
  await page.getByRole("button",{name:"Åbn kalender"}).click();
  const panel=page.getByRole("dialog",{name:"Kalender"});
  const add=panel.getByRole("button",{name:"+ Ny aftale"});
  await panel.getByRole("button",{name:"Uge",exact:true}).click();
  await panel.locator(".wall-agenda-column").nth(6).waitFor();
  assert.ok(await add.isDisabled());
  await page.evaluate(()=>{window.readOnly=false});
  await panel.getByRole("button",{name:"Dag",exact:true}).click();
  await panel.locator(".wall-agenda-column").first().waitFor();
  assert.equal(await panel.locator(".wall-agenda-column").count(),1);
  await panel.getByRole("button",{name:"Næste dag"}).click();
  await panel.locator(".wall-agenda-column").getByText("Juledag",{exact:true}).waitFor();
  await panel.getByRole("button",{name:"Måned",exact:true}).click();
  await panel.locator(".wall-agenda-month-cells").getByText("Fødselsdag",{exact:true}).waitFor();
  await add.click();
  await panel.getByLabel("Titel",{exact:true}).fill("Eksempel");
  await panel.getByLabel("Type",{exact:true}).selectOption("birthday");
  await panel.getByRole("button",{name:"Gem i kalender",exact:true}).click();
  await panel.getByText(/Gemning er ikke bekræftet/).waitFor();
  assert.ok(await panel.getByLabel("Titel",{exact:true}).isDisabled());
  await panel.getByRole("button",{name:"Tjek samme gemmeforsøg"}).click();
  await panel.getByText("Gemt i kalenderen.").waitFor();
  const sent=await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/calendar_create")));
  assert.equal(sent.length,2);
  assert.match(sent[0].request_id,/^[0-9a-f]{32}$/);
  assert.deepEqual({...sent[0],check_only:true},sent[1]);
  assert.equal(sent[0].birthday,true);
  assert.equal(sent[0].entity,"calendar.family");
  await page.evaluate(()=>{window.failReads=true});
  await panel.getByRole("button",{name:"Forrige måned"}).click();
  await panel.getByText("Kalenderen kunne ikke hentes.").waitFor();
  assert.ok(await add.isDisabled());
  assert.deepEqual(errors,[]);
});
