import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Control center uses only authorized board players and rechecks access before media services",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  for(const [width,height] of [[1664,1056],[1366,768],[390,844]]){
  const page=await browser.newPage({viewport:{width,height}});
  const failures=[];
  page.on("pageerror",error=>failures.push(error.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(path==="/photo0.jpg"&&process.env.TLB_FIXTURES)
      return route.fulfill({contentType:"image/jpeg",body:await readFile(process.env.TLB_FIXTURES+"/photo0.jpg")});
    if(path==="/photo0.jpg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="green"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const {theme,...patch}=buildBoardTemplate("morning-dk",{},{orientation:innerWidth<600?"portrait":"landscape"});
    window.panel=panel;window.actions=[];
    patch.widgets.find(w=>w.kind==="wall-status").wallDevices=["media_player.stue","light.lampe"];
    const unit={state:"playing",attributes:{friendly_name:"Stue",media_title:"Morgenradio",media_artist:"Teststation",supported_features:5,volume_level:0.35,entity_picture:"/photo0.jpg"}};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{"media_player.stue":unit,"media_player.andet":{state:"idle",attributes:{friendly_name:"Andet"}},
        "light.lampe":{state:"on",attributes:{friendly_name:"Læselys"}}},callService:async(...args)=>actions.push(args),connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return {...theme,...patch,profiles:{},autoReturn:0};
        if(req.type==="tiny_liveboard/calendar")return {items:[{title:"Planlægningsmøde",when:Date.now()/1000+1200,until:Date.now()/1000+3000,startDay:req.start}]};
        return {items:[]};
      }};
    document.body.append(panel);
  });
  await page.getByRole("button",{name:"Smart Home",exact:true}).click();
  const bar=page.locator(".wall-player-bar");
  await bar.waitFor();
  assert.equal(await bar.locator("option").count(),1);
  assert.match(await bar.innerText(),/Morgenradio/);
  assert.ok(await bar.locator("img").evaluate(async img=>{
    await img.decode();
    return img.naturalWidth>0&&getComputedStyle(img).objectFit==="contain"&&img.clientWidth===48;
  }));
  assert.ok(await bar.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/controls"+width+".png"});
  await bar.getByRole("button",{name:/Pause/}).click();
  await bar.getByLabel("Lydstyrke").evaluate(el=>{el.value=42;el.dispatchEvent(new Event("change"))});
  assert.deepEqual(await page.evaluate(()=>actions),[
    ["media_player","media_pause",{entity_id:"media_player.stue"}],
    ["media_player","volume_set",{entity_id:"media_player.stue",volume_level:.42}]
  ]);
  await bar.evaluate(el=>{
    panel.board._hass.states["media_player.stue"].state="unavailable";
    el.querySelector("button").click();
  });
  assert.equal(await page.evaluate(()=>actions.length),2);
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
