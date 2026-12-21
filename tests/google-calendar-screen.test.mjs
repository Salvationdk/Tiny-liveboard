import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {googleBusyText, googleScreenReader} from "../custom_components/tiny_liveboard/frontend/google-calendar-screen.js";

const NOW = +new Date("2026-12-20T08:00:00Z");
const block = {start:"2026-12-20T09:00:00+00:00",end:"2026-12-20T10:00:00+00:00",all_day:false,title:"DO NOT SHOW"};
const good = {status:"complete", blocks:[block]};
const settle = () => new Promise(resolve=>setImmediate(resolve));

test("only valid projected times; incomplete is not free, and all-day end is exclusive",()=>{
  assert.match(googleBusyText(good,NOW,"Europe/Copenhagen"),/Google · Optaget .*10[.:]00–11[.:]00/);
  assert.doesNotMatch(googleBusyText(good,NOW,"Europe/Copenhagen"),/DO NOT SHOW/);
  assert.match(googleBusyText({status:"incomplete",blocks:[]},NOW,"UTC"),/Ufuldstændig/);
  assert.equal(googleBusyText({status:"throttled",blocks:[]},NOW,"UTC"),"");
  assert.equal(googleBusyText({status:"complete",blocks:[{...block,start:"tomorrow"}]},NOW,"UTC"),"");
  assert.match(googleBusyText({status:"complete",blocks:[{start:"2026-12-19",end:"2026-12-20",all_day:true}]},NOW,"UTC"),/Ingen kommende/);
});

test("screen reader discards late results, avoids duplicate reads and clears on timer expiry",async()=>{
  let t=NOW,text="",calls=0,resolve,fn;
  let scope={user:"owner",socket:{},generation:0,board:"a".repeat(32),device:"b".repeat(32),zone:"UTC",
    call:()=>{calls++;return new Promise(r=>resolve=r)}};
  const reader=googleScreenReader({scope:()=>scope,paint:x=>text=x,now:()=>t,timeout:f=>{fn=f},clear:()=>{}});
  reader.tick(); reader.tick(); await settle(); assert.equal(calls,1);
  scope={...scope,board:"c".repeat(32)}; resolve(good); await settle(); assert.equal(text,"");
  reader.tick(); await settle(); resolve(good); await settle(); assert.match(text,/Optaget/);
  t+=65000; reader.tick(); await settle(); assert.equal(text,"");
  fn(); assert.equal(text,"");
  resolve(good); await settle(); assert.equal(text,"");
  reader.tick(); await settle(); assert.equal(calls,3);
  scope=null; reader.reset(); assert.equal(text,"");
});

const front=new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);
test("real Studio requires confirmation; a live wall clears on role loss and server invalidation",
  {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1024,height:650}});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(!url.pathname.endsWith(".js"))return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
    return readFile(new URL(url.pathname.slice(1),front)).then(body=>route.fulfill({contentType:"text/javascript",body}));
  });
  const fixtures=async (isWall)=>{
    await import("/display.js");
    const id="a".repeat(32), dev="b".repeat(32);
    localStorage.setItem("tiny-liveboard-device",dev);
    const connection=new EventTarget();
    connection.connected=true;
    connection.subscribeMessage=async (callback,{type,profile})=>{
      if(type.endsWith("client_watch")){window.server=callback;callback({saved:{},profile,editing:false});}
      return ()=>{};
    };
    let grant={enabled:false,revision:0};
    window.calls=[];
    let available=true;
    window.revoke=()=>{available=false;window.server({google_calendar_changed:true});};
    const config={profiles:{Day:{widgets:[{kind:"calendar",title:"Kalender",x:10,y:15,w:45,h:40,z:2}]}},
      _liveboard_ids:{Day:id}};
    const hass={connection,user:{is_admin:true,id:"admin"},states:{},config:{time_zone:"Europe/Copenhagen"},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type.endsWith("/get"))return config;
        if(msg.type.endsWith("/calendar"))return {items:[]};
        if(msg.type.endsWith("/google_calendar_display"))return available?
          {status:"complete",blocks:[{start:"2026-12-20",end:"2099-12-21",all_day:true,title:"PRIVATE HIDDEN"}]}:
          {status:"unavailable",blocks:[]};
        if(msg.action==="display_status")return {calendar_display:grant,calendar_linked:true,
          boards:[{id,name:"Dagen"}],devices:[{id:dev,name:"Vægskærm"}]};
        if(msg.action==="display_configure"){
          grant=msg.display_enabled?{enabled:true,revision:grant.revision+1,device_id:dev,board_id:id}:
            {enabled:false,revision:grant.revision+1};return {calendar_display:grant};
        }
        return [];
      }};
    const panel=document.createElement("tiny-liveboard-panel");
    panel.style.height="650px";
    document.body.append(panel);
    panel.hass=hass;
    window.loseRole=()=>{panel.hass={...hass,user:{...hass.user,is_admin:false}};};
  };

  await page.goto("https://calendar.test/tiny-liveboard-studio");
  await page.evaluate(fixtures,false);
  await page.getByRole("button",{name:"Skærme og tidsplan",exact:true}).click();
  await page.getByText("Google-konto",{exact:true}).click();
  const panel=page.getByRole("group",{name:"Google Kalender på skærm"});
  await panel.getByRole("button",{name:"Hent skærme og LiveBoards"}).click();
  await panel.getByLabel("LiveBoard",{exact:true}).selectOption("a".repeat(32));
  await panel.getByLabel("Skærm",{exact:true}).selectOption("b".repeat(32));
  const save=panel.getByRole("button",{name:"Aktivér skærmvisning"});
  assert.equal(await save.isDisabled(),true);
  await panel.getByRole("checkbox").check(); await save.click();
  await panel.getByText(/Gemt: optaget-tider/).waitFor();
  await panel.getByRole("button",{name:"Slå skærmvisning fra"}).click();
  await panel.getByText("Skærmvisning er slået fra.").waitFor();
  const posted=await page.evaluate(()=>calls.filter(m=>m.action==="display_configure"));
  assert.deepEqual(posted.map(m=>[m.display_revision,m.display_enabled]),[[0,true],[1,false]]);
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/google_calendar_display")).length),0);

  await page.goto("https://calendar.test/tiny-liveboard?profile=Day");
  await page.evaluate(fixtures,true);
  await page.getByText(/^Google · Optaget/).first().waitFor();
  assert.equal(await page.getByText("PRIVATE HIDDEN",{exact:true}).count(),0);
  await page.evaluate(()=>revoke());
  await page.getByText(/^Google · Optaget/).first().waitFor({state:"hidden"});
  await page.evaluate(()=>loseRole());
  await page.getByText(/^Google · Optaget/).first().waitFor({state:"hidden"});
  assert.deepEqual(errors,[]);
});
