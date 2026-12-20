import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("morning preset renders Work4 cards in the real panel using filtered news and explicit HA controls",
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
    if(path==="/pic.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="teal"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const items=[{title:"Valgt artikel",image:"https://board.test/pic.svg",
      url:"https://board.test/valgt",body:"Kun denne kildes nyhedsindhold",publisher:"Valgt"}];
    const {theme,...patch}=buildBoardTemplate("morning-dk",{widgets:[
      {kind:"news",morningNews:true,newsFeeds:["valgt"]},
      {kind:"news",newsFeeds:["bjælke"]},
      {kind:"wall-morning-controls",wallDevices:["light.valgt","sensor.temp","light.mangler"]},
    ]});
    window.panel=document.createElement("tiny-liveboard-panel");
    window.calls=[];
    const data={...theme,...patch,profiles:{},autoReturn:0};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{
        "light.valgt":{state:"off",attributes:{friendly_name:"Valgt lys"}},
        "light.udeladt":{state:"on",attributes:{friendly_name:"Udeladt lys"}},
        "sensor.temp":{state:"21",attributes:{friendly_name:"Temperatur",unit_of_measurement:"°C"}},
      },services:{light:{toggle:{}}},connection:{connected:true},
      callService:async(...args)=>calls.push(args),
      callWS:async ({type,feeds})=>{
        if(type==="tiny_liveboard/get")return data;
        if(type==="tiny_liveboard/news")return {items:feeds?.includes("valgt")?items:
          [{title:"Kun i bjælken",url:"https://board.test/stribe"}]};
        return [];
      }};
  });
  await page.evaluate(()=>document.body.append(panel));
  const news=page.locator('.ha-widget[data-news-view="morning"]');
  const controls=page.locator('.ha-widget[data-kind="wall-morning-controls"]');
  await news.getByRole("button",{name:/Valgt artikel/}).waitFor();
  const imageFit=await news.locator("img").evaluate(async image=>{
    await image.decode();
    return {width:image.naturalWidth,fit:getComputedStyle(image).objectFit};
  });
  assert.deepEqual(imageFit,{width:72,fit:"contain"});
  assert.equal(await news.getByText("Kun i bjælken").count(),0);
  await page.locator('.ha-widget[data-kind="news"]:not([data-news-view])').getByText("Kun i bjælken").waitFor();
  if(process.env.TLB_MORNING_CAPTURE)await page.screenshot({path:process.env.TLB_MORNING_CAPTURE});
  await news.getByRole("button",{name:/Valgt artikel/}).click();
  await page.locator("dialog.news-article-reader").getByRole("heading",{name:"Valgt artikel"}).waitFor();
  await page.keyboard.press("Escape");
  await controls.getByRole("button",{name:/Valgt lys/}).click();
  assert.deepEqual(await page.evaluate(()=>calls),[["light","toggle",{entity_id:"light.valgt"}]]);
  assert.equal(await controls.getByRole("button",{name:/Temperatur/}).isEnabled(),false);
  assert.equal(await controls.getByText("Udeladt lys").count(),0);
  assert.equal(await controls.getByText("light.mangler").count(),0);
  await page.evaluate(()=>{panel.board.previewMode=true;panel.board.refresh()});
  assert.equal(await controls.getByRole("button",{name:/Valgt lys/}).isEnabled(),false);
  for(const [width,height] of [[1366,768],[390,844]]){
    await page.setViewportSize({width,height});
    const [n,c]=await Promise.all([news.boundingBox(),controls.boundingBox()]);
    assert.ok(n&&c&&n.y+n.height<=c.y+1&&n.height>0&&c.height>0);
  }
  assert.deepEqual(failures,[]);
});
