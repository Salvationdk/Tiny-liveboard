import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Desktop and mobile Studio route to existing controls without a write",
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
    if(path==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard-studio");
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    window.writes=[];
    const data={profiles:{Morgen:{},Dag:{},Nat:{}},screens:{wall:"Nat"},autoReturn:0,_revision:1,
      schedules:[{screen:"wall",profile:"Morgen",start:"06:00",end:"12:00",days:[1,2,3,4,5]},
        {screen:"wall",profile:"Dag",start:"12:00",end:"21:00",days:[0,1,2,3,4,5,6]}]};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return data;
        if(req.type.endsWith("/client_list"))return [{device:"wall",name:"Køkken",online:true,primary:true,profile:"Dag",
          metrics:{viewport:{width:1664,height:1056},screen:{width:1664,height:1056},dpr:1,orientation:"landscape",version:"Test",browser:"Test"}}];
        if(req.type.endsWith("/control_snapshot"))return [
          {device:"k",name:"Køkken",primary:true,profile:"Dag",online:true},
          {device:"s",name:"Stue",profile:"Morgen",online:true},
          {device:"h",name:"Have",profile:"Morgen",online:false}];
        if(req.type.endsWith("/control_switch"))writes.push(req);
        if(req.type.includes("save"))writes.push(req);
        return [];
      }};
    document.body.append(panel);
  });
  const nav=page.locator(width===390?".studio-dock":".studio-side");
  if(width===390){
    await page.locator(".studio-screen-quick").waitFor();
    await page.getByRole("button",{name:"Planlæg skift",exact:true}).click();
    await page.locator(".studio-week .week-track").first().waitFor();
    await page.getByRole("button",{name:"Redigér layout",exact:true}).click();
  }
  await nav.waitFor();
  if(width!==390){
    const target=nav.getByRole("button",{name:/Køkken/});
    await target.click();
    assert.equal(await page.locator(".studio-preview-controls label select").first().inputValue(),"wall");
    await nav.getByRole("button",{name:"Egenskaber"}).click();
  }
  await nav.getByRole("button",{name:/Tids/}).click();
  await page.locator(".studio-week .week-track").first().waitFor();
  if(width===390)await page.locator(".studio-screen-quick").getByRole("button",{name:"Designbibliotek",exact:true}).click();
  else await nav.getByRole("button",{name:/Design/}).click();
  await page.locator(".tl-library-grid").waitFor();
  await nav.getByRole("button",{name:"Layout",exact:true}).click();
  const canvas=page.locator(".studio-canvas");
  await canvas.waitFor();
  const tools=canvas.getByRole("navigation",{name:"Genveje til layout"});
  await tools.getByRole("button",{name:"Vis lagoversigt"}).click();
  await page.locator(".studio-layer-list").waitFor();
  if(width===390){
    assert.ok(await canvas.isHidden());
    await page.getByRole("button",{name:"Forhåndsvisning",exact:true}).click();
    await nav.getByRole("button",{name:"Indstillinger",exact:true}).click();
    await page.getByText("Elementindstillinger",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Forhåndsvisning",exact:true}).click();
  }
  await tools.getByRole("button",{name:"Vis layoutlærred",exact:true}).waitFor();
  await canvas.locator(".studio-target-context strong").waitFor();
  if(width===390){
    const select=page.locator(".studio-preview-controls label select").first();
    await select.selectOption({index:0});
    const fit=page.getByRole("button",{name:"Forstør forhåndsvisning"});
    await fit.waitFor();
    await page.waitForTimeout(200);
    const surface=page.locator(".studio-canvas-surface");
    const small=await surface.boundingBox(),box=await canvas.boundingBox();
    assert.ok(small.y+small.height<=box.y+box.height+1);
    await fit.click();
    assert.ok((await surface.boundingBox()).width>small.width);
    await page.getByRole("button",{name:"Vis hele tavlen"}).click();
  }
  await page.waitForTimeout(300);
  for(const el of [nav,canvas,page.locator(".studio-body")])
    assert.ok(await el.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.clientHeight>0));
  if(width===390)assert.ok(await nav.locator("button").evaluateAll(nodes=>nodes.every(n=>n.clientHeight>=44)));
  if(process.env.TLB_CAPTURE_DIR){
    if(width!==390)await tools.getByRole("button",{name:"Vis elementindstillinger"}).click();
    await page.waitForTimeout(100);
    await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/studio"+width+".png"});
  }
  if(width===390)await page.getByLabel("Studio sektion",{exact:true}).selectOption("Indstillinger");
  else await page.locator(".studio-nav").getByRole("button",{name:"Indstillinger",exact:true}).click();
  await page.getByText("Selvtest",{exact:true}).click();
  await page.getByRole("button",{name:"Test forbindelsen til målskærmen"}).waitFor();
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
