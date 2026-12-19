import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {nightFilter,fitBoardCameras} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {framePaths} from "../custom_components/tiny_liveboard/frontend/photo-frame.js";

test("local photos, duplicates, unsafe paths and bounded playlists",()=>{
  assert.deepEqual(framePaths("/local/År/Blå sø.jpg\r\n /local/x.PNG\n/local/x.PNG"),["/local/År/Blå sø.jpg","/local/x.PNG"]);
  for(const path of ["https://host/a.jpg","//host/a.png","/local//img.png","/local/a.png?x=1","/local/x.svg",
    "/local/../a.jpg","/local/%2E%2E/image.png","/local/a\\b.png","/local/a.png\n".repeat(41),null])
    assert.equal(framePaths(path),null);
});

test("dimming follows HA time with overnight, daylight, DST and limits",()=>{
  const at=(time,options={})=>nightFilter({nightBrightness:"40",...options},new Date(time),"Europe/Copenhagen");
  assert.equal(at("2026-03-28T20:59Z"),"");
  assert.equal(at("2026-03-28T21:00Z"),"brightness(40%)");
  assert.equal(at("2026-03-29T04:59Z"),"brightness(40%)");
  assert.equal(at("2026-03-29T05:00Z"),"");
  assert.equal(at("2026-10-25T00:30Z",{nightBrightness:1}),"brightness(20%)");
  assert.equal(at("2026-10-25T01:30Z",{nightBrightness:100}),"");
  assert.equal(at("2026-12-01T10:17Z",{nightStart:"11:17",nightEnd:"11:18"}),"brightness(40%)");
  assert.equal(at("2026-12-01T22:17Z",{nightStart:"07:00"}),"");
  assert.equal(at("2026-12-01T22:17Z",{nightEnd:"bad"}),"");
});

test("a collapsed mobile preview can lay out again after measurement",()=>{
  assert.deepEqual(fitBoardCameras({},["c0","c1"],[]),{});
});

test("side-by-side camera stays clear of a resized ticker without mutating the layout",()=>{
  const boxes={c0:{x:0,y:0,w:45,h:90},c1:{x:50,y:0,w:50,h:90}};
  const result=fitBoardCameras(boxes,["c0","c1"],[{kind:"news",x:0,y:75,w:50,h:25}]);
  assert.equal(result.c0.h,75);assert.equal(result.c1.h,90);assert.equal(boxes.c0.h,90);
});

const executablePath=process.env.TLB_CHROMIUM;
async function setup(t,studio=false){
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path.startsWith("/tiny-liveboard"))return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(/^\/[\w-]+\.js$/.test(path))return route.fulfill({contentType:"text/javascript",
      body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    if(["/local/a.png","/local/b.png"].includes(path))return route.fulfill({contentType:"image/png",
      body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")});
    return route.fulfill({status:404,body:""});
  });
  await page.goto("https://board.test/tiny-liveboard"+(studio?"-studio":""));
  await page.clock.setFixedTime(new Date("2026-03-28T22:30:00Z"));
  await page.evaluate(async admin=>{
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    window.build=buildBoardTemplate;
    const cfg=build("photo-frame");
    Object.assign(cfg.widgets[0],{x:10,y:15,w:80,h:70,frameImages:"/local/a.png\n/local/error.png\n/local/b.png",frameSeconds:5});
    window.panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    const connection=new EventTarget();
    connection.subscribeMessage=async()=>()=>{};
    window.calls=[];
    panel.hass={connection,user:{id:"local",is_admin:admin},states:{},config:{time_zone:"Europe/Copenhagen"},
      callWS:async msg=>{
        calls.push(msg.type);
        if(msg.type==="tiny_liveboard/save"){window.saved=msg.config;return {_revision:1}}
        if(msg.type==="tiny_liveboard/get")return {profiles:{},...(admin?{}:cfg),nightBrightness:"40"};
        if(msg.type==="tiny_liveboard/local_layout")return null;
        if(msg.type==="tiny_liveboard/news")return {items:[]};
        return [];
      }};
  },studio);
  await page.waitForFunction(()=>window.panel?.board?.shadowRoot?.querySelector(".board"));
  return {page,errors};
}

test("actual panel plays, pauses, skips failed images, expands and returns without Google",{skip:!executablePath},async t=>{
  const {page,errors}=await setup(t);
  const image=page.locator(".photo-frame img");
  await image.waitFor();
  assert.equal(await image.getAttribute("src"),"/local/a.png");
  assert.equal(await page.locator(".board").evaluate(el=>el.style.filter),"brightness(40%)");
  const width=(await image.boundingBox()).width;
  await page.getByLabel("Udvid widget til fuld skærm").click();
  assert.ok((await image.boundingBox()).width>width);
  await page.getByLabel("Sæt billedskift på pause").click();
  await page.clock.setFixedTime(new Date("2026-03-28T22:31:00Z"));
  await page.evaluate(()=>panel.board.refresh());
  assert.equal(await image.getAttribute("src"),"/local/a.png");
  await page.getByLabel("Næste billede").click();
  await page.locator('img[src="/local/b.png"]').waitFor();
  await page.getByLabel("Forrige billede").click();
  await page.locator('img[src="/local/a.png"]').waitFor();
  await page.getByLabel("Næste billede").click();
  await page.locator('img[src="/local/b.png"]').waitFor();
  await page.getByLabel("Fortsæt billedskift").click();
  await page.clock.setFixedTime(new Date("2026-03-29T05:00:00Z"));
  await page.evaluate(()=>panel.board.refresh());
  await page.locator('img[src="/local/a.png"]').waitFor();
  assert.equal(await page.locator(".board").evaluate(el=>el.style.filter),"");
  await page.getByLabel("Luk fuld skærm").click();
  assert.equal((await image.boundingBox()).width,width);
  await page.evaluate(()=>{
    const b=panel.board;
    b.applyConfig({...b.cfg,widgets:[{...b.cfg.widgets[0],frameImages:"/local/fail.png"}]});
  });
  await page.getByText("Billederne kunne ikke indlæses").waitFor();
  await page.evaluate(()=>{
    const b=panel.board;
    b.applyConfig({...b.cfg,widgets:[{...b.cfg.widgets[0],frameImages:"",imageUrl:"/local/b.png"}]});
  });
  await page.locator('.widget-image[src$="b.png"]').waitFor();
  assert.equal(await page.evaluate(()=>calls.some(c=>c.includes("google"))),false);
  for(const [width,height] of [[1024,600],[600,1024]]){
    await page.setViewportSize({width,height});
    const boxes=await page.evaluate(portrait=>{
      const b=panel.board;
      const patch=build("camera-agenda",{camera0:"camera.front",camera1:"camera.back"},{orientation:portrait?"portrait":"landscape",includeNews:true});
      b.applyConfig({...b.cfg,...patch});b.layout();
      return [...b.shadowRoot.querySelectorAll("#c0,#c1,.ha-widget")].map(el=>el.getBoundingClientRect().toJSON());
    },height>width);
    assert.equal(boxes.length,6);
    assert.ok(boxes.every((a,i)=>a.width>0&&a.height>0&&boxes.slice(i+1).every(b=>
      a.right<=b.left+.1||a.bottom<=b.top+.1||b.right<=a.left+.1||b.bottom<=a.top+.1)),JSON.stringify(boxes));
  }
  assert.deepEqual(errors,[]);
});

test("Studio inserts a frame and previews the editable album before saving",{skip:!executablePath},async t=>{
  const {page,errors}=await setup(t,true);
  await page.locator(".studio-template-picker").waitFor({state:"attached"});
  await page.locator(".studio-template-picker").evaluate(el=>{el.closest("details").open=true});
  await page.getByLabel("Layoutskabelon",{exact:true}).selectOption("photo-frame");
  await page.getByText("Anvend i udkast",{exact:true}).click();
  const field=page.getByPlaceholder("/local/ferie/strand.jpg");
  await field.evaluate(el=>{for(let node=el;node;node=node.parentElement)if(node.tagName==="DETAILS")node.open=true});
  await field.fill("/local/a.png\n/local/b.png");await field.blur();
  await page.locator('.studio-preview-window .photo-frame img[src="/local/a.png"]').waitFor();
  assert.equal(await page.evaluate(()=>calls.some(c=>c.endsWith("/save"))),false);
  await page.getByLabel("Dæmp fra",{exact:true}).evaluate(field=>{
    field.value="21:15";field.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await page.getByText("Gem som fælles standard",{exact:true}).evaluate(button=>button.click());
  await page.waitForFunction(()=>window.saved);
  assert.deepEqual(await page.evaluate(()=>[saved.nightStart,saved.nightEnd,saved.nightBrightness,saved.widgets[0].frameImages]),
    ["21:15","07:00","40","/local/a.png\n/local/b.png"]);
  assert.deepEqual(errors,[]);
});
