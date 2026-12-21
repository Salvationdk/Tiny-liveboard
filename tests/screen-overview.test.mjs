import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Studio shows authorized screen cards and effective weekly bands without switching",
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
    const data={profiles:{Morgen:{widgets:[{kind:"calendar",x:55,y:4,w:41,h:65}]},Dag:{widgets:[{kind:"wall-weather",x:4,y:3,w:90,h:60}]},Nat:{}},screens:{wall:"Nat"},autoReturn:0,_revision:1,
      schedules:[{screen:"wall",profile:"Morgen",start:"06:00",end:"12:00",days:[1,2,3,4,5]},
        {screen:"wall",profile:"Dag",start:"12:00",end:"21:00",days:[0,1,2,3,4,5,6]}]};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return data;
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
  const tab=page.getByRole("button",{name:"Skærme og tidsplan",exact:true});
  await page.locator(".studio-panel-stack").waitFor({state:"attached"});
  if(await tab.isVisible())await tab.click();
  else await page.getByLabel("Studio sektion",{exact:true}).selectOption("Skærme og tidsplan");
  const cards=page.locator(".tl-screen-cards");
  await cards.waitFor();
  assert.equal(await cards.locator("li").count(),3);
  assert.doesNotMatch(await cards.locator("li").filter({hasText:"Have"}).innerText(),/Morgen/);
  assert.equal(await cards.getByRole("img").count(),2);
  assert.equal(await cards.locator("li").filter({hasText:"Have"}).getByRole("img").count(),0);
  assert.equal(await page.locator(".studio-canvas").isVisible(),false);
  if(width>=1200){
    const [side,quick,overview]=await Promise.all([page.locator(".studio-side").boundingBox(),page.locator(".studio-screen-quick").boundingBox(),cards.boundingBox()]);
    assert.ok(side.width<300&&quick.x>=side.x+side.width&&quick.y<side.y+40&&overview.y>quick.y);
  }
  const search=page.getByRole("searchbox",{name:"Søg blandt skærme"});
  await search.fill("KØKKEN");
  assert.equal(await cards.locator("li:visible").count(),1);
  await search.fill("ingen registreret skærm med det navn");
  await page.getByText("Ingen skærme matcher søgningen.").waitFor();
  await search.clear();
  assert.equal(await cards.locator("li:visible").count(),3);
  const schedule=page.getByText("Tidsplan · TimeSwitch",{exact:true});
  if(!(await schedule.evaluate(el=>el.parentElement.open)))await schedule.click();
  const week=page.locator(".studio-week");
  await week.locator(".week-days button").first().waitFor();
  assert.equal(await week.locator(".week-days button").count(),7);
  const [profileBox,planBox]=await Promise.all([
    page.locator("summary").getByText("Gemte layouts",{exact:true}).boundingBox(),schedule.boundingBox()]);
  if(width>750)assert.ok(profileBox.x<planBox.x&&Math.abs(profileBox.y-planBox.y)<10);
  else assert.ok(planBox.y<profileBox.y);
  assert.equal(await week.locator(".week-axis span:visible").count(),width>600?9:5);
  assert.match(await week.locator(".week-track").first().textContent(),/Morgen/);
  await week.locator(".week-days button").last().click();
  assert.equal(await week.locator(".week-days button").last().getAttribute("aria-pressed"),"true");
  for(const [el,id] of [[cards,"screens"],[week.locator(".week-days"),"week"]]){
    if(id==="week")await el.scrollIntoViewIfNeeded();
    assert.ok(await el.evaluate(n=>n.clientWidth>0&&n.scrollWidth<=n.clientWidth+1));
    if(process.env.TLB_CAPTURE_DIR){
      if(id==="screens")await el.evaluate(n=>{
        for(let parent=n.parentElement;parent;parent=parent.parentElement)parent.scrollTop=0;
      });
      await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/"+id+width+".png"});
    }
  }
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
