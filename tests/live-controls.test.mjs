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
  await page.goto("https://board.test/tiny-liveboard?screen=wall");
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const {theme,...patch}=buildBoardTemplate("morning-dk",{},{orientation:innerWidth<600?"portrait":"landscape"});
    window.panel=panel;window.actions=[];
    patch.widgets.find(w=>w.kind==="wall-status").wallDevices=["media_player.stue","light.lampe"];
    const unit={state:"playing",attributes:{friendly_name:"Stue",media_title:"Morgenradio",media_artist:"Teststation",media_duration:240,media_position:72,supported_features:5,volume_level:0.35,entity_picture:"/photo0.jpg"}};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{"media_player.stue":unit,"media_player.andet":{state:"idle",attributes:{friendly_name:"Andet"}},
        "light.lampe":{state:"on",attributes:{friendly_name:"Læselys"}}},callService:async(...args)=>actions.push(args),connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return {...theme,...patch,camera0:"camera.hidden",
          profiles:{Dag:{},Nat:{}},screens:{wall:"Dag"},
          schedules:[{screen:"wall",profile:"Nat",start:"22:00",end:"06:00",days:[0,1,2,3,4,5,6]}],autoReturn:0};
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
  const track=bar.getByRole("progressbar",{name:"Rapporteret afspilningsposition"});
  assert.equal(await track.getAttribute("value"),"72");
  assert.equal(await track.getAttribute("max"),"240");
  assert.match(await bar.locator(".wall-player-track").innerText(),/1:12.*4:00/s);
  await page.locator("dialog.wall-detail .wall-full-clock time").waitFor();
  assert.ok(await bar.locator("img").evaluate(async img=>{
    await img.decode();
    return img.naturalWidth>0&&getComputedStyle(img).objectFit==="contain"&&img.clientWidth===48;
  }));
  assert.ok(await bar.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  const controls=page.locator('.wall-detail[data-wall-kind="devices"]');
  const overview=controls.locator(".wall-control-overview");
  const tiles=overview.locator(".wall-control-mini .wall-control-tile");
  const sidebar=overview.locator(".wall-control-side");
  assert.ok(await tiles.count()>3);
  assert.ok(await tiles.locator("svg").count()>3);
  assert.equal(await overview.locator(".wall-control-mini img, .wall-control-mini video, .wall-control-mini iframe").count(),0);
  assert.equal(await overview.locator('.wall-control-tile[data-kind="camera"]').count(),0);
  await sidebar.getByRole("heading",{name:"TimeSwitch"}).waitFor();
  await sidebar.getByText("Ugeplan for denne skærm").waitFor();
  await sidebar.getByText("Ingen aktiv rotation").waitFor();
  await sidebar.getByText("Ingen aktive regler").waitFor();
  assert.ok(await overview.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(width>950){
    const board=await overview.locator(".wall-control-board").boundingBox(),side=await sidebar.boundingBox();
    assert.ok(board.x+board.width<=side.x+1);
  }else{
    const board=await overview.locator(".wall-control-board").boundingBox(),side=await sidebar.boundingBox();
    assert.ok(board.y+board.height<=side.y+1);
  }
  assert.ok((await sidebar.boundingBox()).y<(await bar.boundingBox()).y);
  const schematic=await overview.locator(".wall-control-mini").boundingBox();
  assert.ok(Math.abs(schematic.width/schematic.height-width/height)<.06);
  assert.ok((await bar.boundingBox()).y<(await controls.locator(".wall-device-grid").boundingBox()).y);
  await controls.getByRole("button",{name:"Redigér i Studio"}).waitFor();
  assert.equal(await page.evaluate(()=>actions.length),0);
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
  await controls.getByRole("button",{name:"Sluk",exact:true}).click();
  assert.deepEqual((await page.evaluate(()=>actions)).at(-1),["light","turn_off",{entity_id:"light.lampe"}]);
  await page.evaluate(()=>{panel.board._hass.user={id:"guest",is_admin:false}});
  await controls.getByRole("button",{name:"Redigér i Studio"}).waitFor({state:"detached"});
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
