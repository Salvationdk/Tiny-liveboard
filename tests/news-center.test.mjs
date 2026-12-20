import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("News shows selectable sources and follows the authorized calendar",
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
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="300"><rect width="120" height="300" fill="green"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const {theme,...patch}=buildBoardTemplate("morning-dk",{},{orientation:innerWidth<600?"portrait":"landscape"});
    window.panel=panel;
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return {...theme,...patch,profiles:{},autoReturn:0};
        if(req.type==="tiny_liveboard/calendar")return {items:[{title:"Planlægningsmøde",when:Date.now()/1000+1200,until:Date.now()/1000+3000,startDay:req.start}]};
        return {items:[]};
      }};
    document.body.append(panel);
  });
  await page.locator(".widget-agenda").first().waitFor();
  await page.evaluate(async()=>{
    const board=panel.board;
    const {openWallView}=await import("/wall.js");
    const items=["Ny vindmøllepark ved kysten","Weekendens arrangementer","Dagens lokale udsigt"].map((title,i)=>({
      title,publisher:i?"Lokalt":"Indland",image:"https://board.test/photo0.jpg",
      body:"Eksempel fra den valgte nyhedskilde.",published:Math.floor(Date.now()/1000)
    }));
    openWallView(board,"news",{},items);
    board.refreshAgendaWidgets();
  });
  const root=page.locator(".news-center");
  await root.locator(".news-event").first().waitFor();
  assert.match(await root.locator(".news-agenda").innerText(),/Planlægningsmøde/);
  assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  for (const selector of [".wall-news-lead img",".wall-news-more article img"]) {
    const photo=root.locator(selector).first();
    await photo.waitFor();
    assert.ok(await photo.evaluate(async img=>{
      await img.decode();
      const bounds=img.getBoundingClientRect(),card=img.closest("article").getBoundingClientRect();
      return img.naturalHeight>0&&getComputedStyle(img).objectFit==="contain"&&
        bounds.width>0&&bounds.height>0&&bounds.left>=card.left-1&&bounds.right<=card.right+1;
    }),selector+" is contained in its card");
  }
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/news"+width+".png"});
  if(width===390)await page.getByLabel("Nyhedskilde",{exact:true}).selectOption("Lokalt");
  else await root.getByRole("button",{name:/Lokalt/}).click();
  assert.doesNotMatch(await root.innerText(),/Ny vindmøllepark/);
  await page.getByLabel("Søg i nyheder").fill("udsigt");
  assert.match(await root.locator(".wall-news-lead").innerText(),/Dagens lokale udsigt/);
  await page.evaluate(()=>panel.board.shadowRoot.querySelector('.ha-widget[data-kind="calendar"]').hidden=true);
  await root.locator(".news-agenda").waitFor({state:"detached"});
  assert.doesNotMatch(await root.innerText(),/Planlægningsmøde/);
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
