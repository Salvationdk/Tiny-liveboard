import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Studio library previews layouts in both orientations before explicit use",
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
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return {profiles:{},autoReturn:0,_revision:1};
        if(req.type.includes("save"))writes.push(req);
        return [];
      }};
    document.body.append(panel);
  });
  const root=page.locator(".studio-template-picker");
  await root.waitFor({state:"attached"});
  if(width===390){
    await page.getByRole("button",{name:"Redigér layout",exact:true}).click();
    await page.locator(".studio-compact-views").getByRole("button",{name:"Indstillinger"}).click();
  }
  await root.evaluate(el=>{
    for(let n=el.parentElement;n;n=n.parentElement)if(n.tagName==="DETAILS")n.open=true;
  });
  const browse=root.getByRole("button",{name:"Åbn designbibliotek"});
  await browse.click();
  const grid=root.locator(".tl-library-grid");
  await grid.scrollIntoViewIfNeeded();
  assert.equal(await page.locator(".studio-canvas").isVisible(),false);
  assert.equal(await root.locator(".tl-library-count").textContent(),"12 af 12 skabeloner");
  const filters=root.getByRole("navigation",{name:"Skabelonkategorier"});
  await filters.getByRole("button",{name:"Infotavler",exact:true}).click();
  assert.equal(await grid.locator("button").count(),4);
  await filters.getByRole("button",{name:"Fokusvisninger",exact:true}).click();
  assert.equal(await grid.locator("button").count(),6);
  await filters.getByRole("button",{name:"Standby og billeder",exact:true}).click();
  assert.equal(await grid.locator("button").count(),2);
  assert.equal(await filters.getByRole("button",{name:"Standby og billeder",exact:true}).getAttribute("aria-pressed"),"true");
  await filters.getByRole("button",{name:"Alle",exact:true}).click();
  assert.equal(await grid.locator(".tl-template-description").count(),12);
  if(width>390){
    const bounds=await grid.boundingBox();
    assert.ok(bounds.width>width*.66);
    const [first,second,third]=await Promise.all([0,1,2].map(i=>grid.locator("button").nth(i).boundingBox()));
    assert.ok(first.x<second.x&&second.x<third.x&&Math.abs(first.y-third.y)<1);
  }
  assert.equal(await grid.locator("button").count(),12);
  assert.equal(await grid.locator("button").filter({has:page.locator("svg.tl-mini-drawing")}).count(),12);
  assert.equal(await grid.locator("img,video,iframe,canvas,svg image").count(),0);
  assert.ok(await grid.locator("svg.tl-mini-drawing").first().evaluate(svg=>{
    const art=svg.getBoundingClientRect(),cell=svg.parentElement.getBoundingClientRect();
    return svg.getAttribute("preserveAspectRatio")==="xMidYMid meet"&&art.width>0&&art.height>0&&
      art.right<=cell.right+1&&art.bottom<=cell.bottom+1;
  }));

  assert.ok(await grid.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1));
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/library"+width+".png"});
  await root.getByLabel("Skabelonens skærmretning").selectOption("portrait");
  assert.equal(await grid.locator('[data-orientation="portrait"]').count(),12);
  await grid.getByRole("button",{name:"Nattilstand / Standby"}).click();
  assert.equal(await root.getByLabel("Layoutskabelon").inputValue(),"standby");
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  await browse.click();
  await grid.getByRole("button",{name:"Tilbudscenter"}).click();
  assert.equal(await root.getByLabel("Layoutskabelon").inputValue(),"offers-center");
  assert.equal(await grid.isVisible(),false);
  assert.equal(await page.locator(".studio-body").getAttribute("data-template-library"),"false");
  await root.getByRole("button",{name:"Anvend i udkast"}).click();
  assert.match(await root.locator("output").innerText(),/Anvendt i udkastet/);
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
