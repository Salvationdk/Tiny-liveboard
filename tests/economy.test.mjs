import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Economy combines authorized prices with searchable, current product photos",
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
    if(path==="/product.jpg"&&process.env.TLB_FIXTURES)
      return route.fulfill({contentType:"image/jpeg",body:await readFile(process.env.TLB_FIXTURES+"/product.jpg")});
    if(path==="/product.jpg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><ellipse cx="60" cy="68" rx="47" ry="9" fill="#223244"/><circle cx="45" cy="44" r="26" fill="#d74834"/><circle cx="77" cy="49" r="23" fill="#b52d22"/><path d="M37 24l9-15 5 12 13-1-12 8-7 11-2-12zM68 33l10-15 5 12 10 1-12 8-5 7-1-11z" fill="#73b147"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.clock.setFixedTime(new Date("2026-12-20T14:31:00Z"));
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const {theme,...patch}=buildBoardTemplate("morning-dk",{},{orientation:innerWidth<600?"portrait":"landscape"});
    window.panel=panel;
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        if(req.type==="tiny_liveboard/get")return {...theme,...patch,profiles:{},autoReturn:0};
        if(req.type==="tiny_liveboard/wall_prices")return {electricity:{zone:"DK2",today:[1,2,1.3,1.1,1.7,1.4].map((value,i)=>({
          value,start:new Date(Date.parse("2026-12-20T08:00:00Z")+i*3600000).toISOString()
        })),
          quarters:[{start:new Date(Math.floor(Date.now()/900000)*900000).toISOString(),value:1.14}]}};
        if(req.type==="tiny_liveboard/offers"){
          if(!["rema","netto"].includes(req.retailer))return {items:[]};
          const product={name:"Tomater",price:12,category:"Grønt",description:"500 g",image:"https://board.test/product.jpg",
            valid_from:"2020-01-01",valid_until:"2099-12-31"};
          return {items:[product,{...product,name:"Cherrytomater",price:14},
            {...product,name:"Udløbet",valid_until:"2020-01-02"},{...product,name:"Uden billede",image:""}]};
        }
        return [];
      }};
    document.body.append(panel);
  });
  const tile=page.locator('.ha-widget[data-kind="wall-offers"]');
  await tile.waitFor();
  await page.evaluate(async()=>{
    const board=panel.board;
    const {openWallView}=await import("/wall.js");
    openWallView(board,"wall-offers",board.cfg.widgets.find(w=>w.kind==="wall-offers"));
  });
  const root=page.locator(".economy-view");
  await root.locator(".wall-offer-row:visible").nth(3).waitFor();
  await root.locator(".wall-chart").first().waitFor();
  assert.doesNotMatch(await root.innerText(),/Udløbet|Uden billede/);
  assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const summary=root.locator(".economy-summary");
  await summary.getByText("1,14 kr./kWh",{exact:true}).first().waitFor();
  assert.match(await summary.innerText(),/Viste tilbud med billede\s+4/);
  assert.match(await summary.innerText(),/Blyfri 95 · senest vist\s+Ikke tilgængelig/);
  assert.doesNotMatch(await summary.innerText(),/Besparelse|Budget/);
  await root.locator(".wall-chart-history svg").waitFor();
  await root.locator(".wall-chart-history").getByText("09.00",{exact:true}).waitFor();
  const img=root.locator(".wall-product-image:visible").first();
  assert.equal(await img.evaluate(el=>getComputedStyle(el).objectFit),"contain");
  if(width>1240){
    const cards=await root.locator(".wall-offer-row:visible").evaluateAll(els=>els.map(el=>el.getBoundingClientRect()));
    assert.ok(cards.every(box=>Math.abs(box.y-cards[0].y)<1));
    const [left,store,right]=await Promise.all([".economy-prices",".economy-store",".economy-summary"]
      .map(s=>root.locator(s).boundingBox()));
    assert.ok(left.x+left.width<=store.x&&store.x+store.width<=right.x);
  }
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/economy"+width+".png"});
  if(width===390){
    await root.getByRole("button",{name:/Se energi og priser/}).click();
    await root.getByRole("button",{name:/Tilbage til tilbud/}).click();
  }
  await root.getByRole("button",{name:"Netto"}).click();
  await root.getByLabel("Søg efter en vare").fill("cherry");
  await root.locator(".wall-offer-row:visible").first().waitFor();
  assert.equal(await root.locator(".wall-offer-row").count(),1);
  assert.match(await root.locator(".wall-result-count").innerText(),/1 tilbud · Netto/);
  assert.match(await summary.innerText(),/Butiksvalg\s+Netto[\s\S]*Viste tilbud med billede\s+1/);
  await page.evaluate(()=>{
    const board=panel.board;
    board.cfg.widgets.find(w=>w.kind==="wall-prices").hidden=true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await summary.getByText(/Spotpris/).waitFor({state:"detached"});
  await root.locator(".economy-prices .wall-price-grid").waitFor({state:"detached"});
  assert.deepEqual(failures,[]);
  await page.close();
 }
});
