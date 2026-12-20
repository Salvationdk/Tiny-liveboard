import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("the morning board renders the existing DMI radar, reports stale/absent data and connects to the full radar",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1664,height:1056}});
  const failures=[];
  page.on("pageerror",error=>failures.push(error.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    window.loadMorning=async(orientation,scenario)=>{
      window.panel?.remove();
      const {theme,...patch}=buildBoardTemplate("morning-dk",{}, {orientation});
      window.panel=document.createElement("tiny-liveboard-panel");
      const data={...theme,...patch,profiles:{},autoReturn:0};
      const canvas=document.createElement("canvas");canvas.width=160;canvas.height=120;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#123247";ctx.fillRect(0,0,160,120);
      ctx.fillStyle="#2de3a1";ctx.fillRect(90,40,20,20);
      const png=canvas.toDataURL("image/png").split(",")[1];
      const id="dk.com.202612201320.500_max.h5";
      const metadata={width:160,height:120,outlines:[[[.25,.25],[.5,.5],[.7,.3]]]};
      window.radarCalls=[];
      panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
        states:{},services:{},connection:{connected:true},
        callWS:async ({type,profile,scan})=>{
          if(type==="tiny_liveboard/get")return data;
          if(type==="tiny_liveboard/radar_frames"){
            radarCalls.push({type,profile});if(scenario==="forbidden")throw Error("Access denied");
            return {frames:scenario==="empty"?[]:[{id,datetime:new Date(Date.now()-120000).toISOString(),stale:scenario==="stale"}]};
          }
          if(type==="tiny_liveboard/radar_image"){
            radarCalls.push({type,profile,scan});
            return {id,png,metadata};
          }
          if(type==="tiny_liveboard/news")return {items:[]};
          return [];
        }};
      document.body.append(panel);
    };
  });
  const tile=page.locator('.ha-widget[data-kind="wall-radar"]');
  const weather=page.locator('.ha-widget[data-kind="wall-weather"]');
  await page.evaluate(()=>loadMorning("landscape","fresh"));
  await tile.getByText(/^DMI · kl\./).waitFor();
  assert.equal(await tile.locator("svg image").count(),1);
  assert.equal(await tile.locator("svg polyline").count(),1);
  assert.equal(await tile.getByText("Ældre data",{exact:false}).count(),0);
  assert.deepEqual(await page.evaluate(()=>radarCalls.map(c=>c.type)),["tiny_liveboard/radar_frames","tiny_liveboard/radar_image"]);
  await tile.getByRole("button",{name:"Udvid widget til fuld skærm"}).click();
  const detail=page.locator("dialog[data-wall-kind=wall-radar]");
  await detail.getByRole("heading",{name:"DMI nedbørsradar"}).waitFor();
  await detail.getByRole("button",{name:"▶ Afspil"}).waitFor();
  await detail.getByRole("button",{name:"× Luk"}).click();
  for(const [width,height,orientation,scenario,message] of [
    [1366,768,"landscape","stale","Ældre data"],
    [390,844,"portrait","empty","Ingen aktuelle radarbilleder"],
    [390,844,"portrait","forbidden","DMI-radar er utilgængelig"],
  ]){
    await page.setViewportSize({width,height});
    await page.evaluate(([o,s])=>loadMorning(o,s),[orientation,scenario]);
    await tile.getByText(message,{exact:false}).waitFor();
    assert.equal(await tile.locator("svg image").count(),scenario==="stale"?1:0);
    const [a,b]=await Promise.all([weather.boundingBox(),tile.boundingBox()]);
    assert.ok(a&&b&&b.height>0&&a.x+a.width<=b.x+1&&b.x+b.width<=width);
  }
  assert.deepEqual(failures,[]);
});
