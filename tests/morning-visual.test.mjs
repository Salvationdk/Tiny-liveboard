import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("small morning tiles keep headlines readable and all eight quick controls reachable",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  const source=await readFile(new URL("../custom_components/tiny_liveboard/frontend/morning-cards.js",import.meta.url));
  await page.setContent('<div id="news" style="width:187px;height:101px"></div><div id="controls" style="width:187px;height:67px"></div>');
  await page.evaluate(async url=>{
    const mod=await import(url);
    const widgets=Array.from({length:8},(_,i)=>({entity:"light.x"+i,kind:"toggle"}));
    const states=Object.fromEntries(widgets.map(w=>[w.entity,{state:"on"}]));
    window.calls=[];
    const hass={states,services:{light:{toggle:{}}},callService:async(...a)=>calls.push(a)};
    const controls=mod.mountMorningControls(document.querySelector("#controls"));
    controls.update({widgets,hass,preview:false});
    mod.mountMorningNews(document.querySelector("#news")).update({
      items:[{title:"En meget lang overskrift om nyheder på telefonens smalle skærm"},{title:"Næste artikel"}],
      openArticle:item=>window.article=item.title
    });
  },"data:text/javascript;base64,"+source.toString("base64"));
  const next=page.getByRole("button",{name:"Næste nyhed"});
  await page.locator(".tiny").first().waitFor();
  const a=await page.locator(".lead").boundingBox(),b=await next.boundingBox();
  assert.ok(a.x+a.width<=b.x);
  await next.click();
  await page.locator(".lead").click();
  assert.equal(await page.evaluate(()=>window.article),"Næste artikel");
  await page.locator(".launch").click();
  assert.equal(await page.locator("dialog[open] .grid button").count(),8);
  await page.locator(".grid button").last().click();
  assert.deepEqual(await page.evaluate(()=>window.calls),[["light","toggle",{entity_id:"light.x7"}]]);
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({state:"hidden"});
  await page.locator(".launch").click();
  await page.evaluate(()=>document.querySelector("#controls").style.cssText="width:437px;height:169px");
  await page.locator("dialog").waitFor({state:"hidden"});
  const grid=page.locator("section .grid");
  await grid.waitFor();
  assert.ok(await grid.evaluate(el=>el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth));
});
