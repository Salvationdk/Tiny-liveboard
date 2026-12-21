import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {boardReadModel,devicePlanKey,selectBoardProfile} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {deviceTimePlanUpdate,readDeviceTimePlan} from "../custom_components/tiny_liveboard/frontend/device-time-plan.js";
const wall="7".repeat(32), other="4".repeat(32), key=devicePlanKey(wall);
const morning="a".repeat(32),night="b".repeat(32),privateId="c".repeat(32);
const config={_revision:3,profiles:{Morgen:{},Nat:{},Privat:{}},_liveboard_ids:{Morgen:morning,Nat:night,Privat:privateId},
  screens:{old:"Morgen",[devicePlanKey(other)]:"Nat"},schedules:[],news:"Uændret"};
const row={device:wall,name:"Køkken",online:true,locked:false,allowedBoardIds:[morning,night]};
const rows=[{name:"Nat",start:"22:00"},{name:"Morgen",start:"06:00"}];
test("device plan uses daily start times across midnight, preserving other screens and the saved layouts",()=>{
  const req=deviceTimePlanUpdate(config,row,rows);
  assert.equal(req.expected_revision,3);
  assert.deepEqual(req.config.screens,{...config.screens,[key]:"Morgen"});
  assert.deepEqual(req.config.profiles,config.profiles);
  assert.deepEqual(req.config.schedules.map(({start,end,profile})=>[start,end,profile]),[["06:00","22:00","Morgen"],["22:00","06:00","Nat"]]);
  assert.deepEqual(readDeviceTimePlan(req.config,wall).rows,[rows[1],rows[0]]);
  const model=boardReadModel(req.config), zone="Europe/Copenhagen";
  const get=(opts,at)=>selectBoardProfile(model,{zone,screen:"old",now:new Date(at),...opts}).profile;
  assert.equal(get({device:wall},"2026-12-21T04:59:00Z"),"Nat");
  assert.equal(get({device:wall},"2026-12-21T05:00:00Z"),"Morgen");
  assert.equal(get({device:wall},"2026-12-21T21:00:00Z"),"Nat");
  assert.equal(get({device:wall,board:morning},"2026-12-21T22:00:00Z"),"Morgen");
  assert.equal(get({device:other},"2026-12-21T08:00:00Z"),"Nat");
  assert.equal(get({screen:key},"2026-12-21T22:00:00Z"),"");
  const fixed=deviceTimePlanUpdate(req.config,row,[{name:"Nat"}]).config;
  assert.deepEqual(fixed.schedules,[]);
  assert.equal(fixed.screens[key],"Nat");
});
test("rejects unavailable layouts, duplicate times, offline targets and replacement of advanced weekday rules",()=>{
  assert.throws(()=>deviceTimePlanUpdate(config,{...row,online:false},rows),/offline/);
  assert.throws(()=>deviceTimePlanUpdate(config,{...row,locked:true},rows),/offline/);
  assert.throws(()=>deviceTimePlanUpdate(config,row,[{name:"Privat"}]),/layouts/);
  assert.throws(()=>deviceTimePlanUpdate(config,row,[...rows.slice(0,1),{name:"Morgen",start:"22:00"}]),/times/);
  const old=deviceTimePlanUpdate(config,row,rows).config;
  old.schedules[0].days=[1,2,3];
  assert.throws(()=>deviceTimePlanUpdate(old,row,rows),/advanced/);
});
test("phone selects the panel, checks layouts and saves only an authorized complete plan", {skip:!process.env.TLB_CHROMIUM}, async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://board.test/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",body:"<!doctype html><meta name='viewport' content='width=device-width, initial-scale=1'><body style='margin:0'></body>"});
    if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard-studio");
  await page.evaluate(async({config,row})=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    window.calls=[];window.target=row;window.saved=config;
    panel.hass={connection:{connected:true},user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},states:{},
      callWS:async req=>{
        calls.push(req);
        if(req.type.endsWith("/get"))return saved;
        if(req.type.endsWith("/control_snapshot"))return [{...target,profile:"Morgen"}];
        if(req.type.endsWith("/save")){
          if(req.expected_revision!==saved._revision)throw Error("conflict");
          return saved={...req.config,_revision:saved._revision+1};
        }
        return [];
      }};
    document.body.append(panel);
  },{config,row});
  const remote=page.getByRole("region",{name:"Fjernskift",exact:true});
  await remote.getByRole("combobox",{name:"Skærm",exact:true}).selectOption(wall);
  const planner=page.getByRole("region",{name:"Planlæg skift på vægpanelet"});
  await planner.getByRole("heading",{name:"Planlæg skift · Køkken"}).waitFor();
  assert.equal(await planner.getByRole("checkbox",{name:"Privat"}).count(),0);
  const save=planner.getByRole("button",{name:"Gem tidsplan",exact:true});
  assert.ok(await save.isDisabled());
  await planner.getByRole("checkbox",{name:"Nat",exact:true}).check();
  assert.ok(await planner.getByLabel("Fra kl. for Nat").isHidden());
  await planner.getByRole("checkbox",{name:"Morgen",exact:true}).check();
  await planner.getByLabel("Fra kl. for Nat").fill("22:00");
  assert.ok(await save.isDisabled());
  await planner.getByLabel("Fra kl. for Morgen").fill("22:00");
  assert.ok(await save.isDisabled());
  await planner.getByLabel("Fra kl. for Morgen").fill("06:00");
  assert.deepEqual(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/save"))),[]);
  assert.ok(await planner.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.getByText("Avanceret · opsætning og backup",{exact:true}).evaluate(el=>el.parentElement.open),false);
  await page.evaluate(()=>window.target={...target,allowedBoardIds:[target.allowedBoardIds[0]]});
  await save.tap();
  await planner.getByRole("status").filter({hasText:"layoutadgang har ændret sig"}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/save"))),[]);
  await page.evaluate(id=>window.target={...target,allowedBoardIds:[...target.allowedBoardIds,id]},night);
  await save.tap();
  await planner.getByRole("status").filter({hasText:"Tidsplan gemt."}).waitFor();
  const writes=await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/save")));
  assert.deepEqual(writes,[deviceTimePlanUpdate(config,row,rows)]);
  await planner.getByRole("checkbox",{name:"Vis kun ur og dato, når kameraerne er rolige"}).check();
  await planner.getByRole("button",{name:"Gem urvalg"}).tap();
  await planner.getByRole("status").filter({hasText:"Urvalg gemt."}).waitFor();
  const actual=await page.evaluate(()=>saved);
  assert.deepEqual(actual.idle_clock_devices,{[wall]:true});
  assert.deepEqual(actual.schedules,writes[0].config.schedules);
  assert.deepEqual(actual.profiles,config.profiles);
  assert.deepEqual(errors,[]);
});
