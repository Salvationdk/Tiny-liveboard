import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {buildBoardTemplate} from "../custom_components/tiny_liveboard/frontend/board-templates.js";

test("the top menu is opt-in and a preset does not invent household device sources",()=>{
 const nav=p=>p.widgets.find(w=>w.kind==="wall-status");
 assert.equal(nav(buildBoardTemplate("morning-dk")).wallNavigation,true);
 assert.equal(nav(buildBoardTemplate("morning-mist")).wallNavigation,false);
 assert.deepEqual(nav(buildBoardTemplate("morning-dk")).wallDevices,[]);
 assert.deepEqual(nav(buildBoardTemplate("morning-dk",{widgets:[{kind:"wall-status",
   wallDevices:["light.actual","camera.private","light.bad-label"]}]})).wallDevices,["light.actual"]);
});

test("actual morning top navigation opens existing views, switches tabs, returns to overview and scrolls on mobile",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
 const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
 const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1664,height:1056}});
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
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
   const {theme,...patch}=buildBoardTemplate("morning-dk");
   window.panel=document.createElement("tiny-liveboard-panel");
   const data={...theme,...patch,profiles:{},autoReturn:0};
   panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},states:{},
     connection:{connected:true},callWS:async ({type})=>type==="tiny_liveboard/get"?data:[]};
 });
 await page.evaluate(()=>document.body.append(panel));
 const nav=page.getByRole("navigation",{name:"Morgenoverblik"});
 const btn=name=>nav.getByRole("button",{name,exact:true});
 const dialogue=page.locator("dialog.wall-detail[open]");
 await nav.waitFor();
 assert.equal(await nav.locator("svg.morning-icon").count(),8);
 await page.locator(".morning-nav-status").getByText("Online",{exact:true}).waitFor();
 assert.equal(await btn("Overblik").getAttribute("aria-current"),"page");
 assert.equal(await btn("Kameraer").isEnabled(),false);
 assert.equal(await btn("Smart Home").isEnabled(),false);
 for(const [name,title] of [["Vejr","Vejrudsigt"],["Kalender","Kalender"],["Nyheder","Nyheder · seneste overskrifter"],["Tilbud","Ugens tilbud"],["Energi","Priser & statistik · el & benzin"]]){
   await btn(name).click();
   await dialogue.getByRole("heading",{name:title,exact:true}).waitFor();
   assert.equal(await btn(name).getAttribute("aria-current"),"page");
 }
 await btn("Overblik").click();
 await dialogue.waitFor({state:"detached"});
 assert.equal(await btn("Overblik").getAttribute("aria-current"),"page");
 await page.setViewportSize({width:390,height:844});
 assert.equal(await nav.evaluate(el=>el.scrollWidth>el.clientWidth),true);
 await btn("Energi").click();
 await dialogue.getByRole("heading",{name:"Priser & statistik · el & benzin",exact:true}).waitFor();
 assert.deepEqual(errors,[]);
});
