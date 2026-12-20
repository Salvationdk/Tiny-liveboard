import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {energyData,normalizeRows,priceTime} from "../custom_components/tiny_liveboard/frontend/energy-data.js";
import {activeOffer} from "../custom_components/tiny_liveboard/frontend/offers-view.js";

test("actual current and cheapest future quarter in Danish time",()=>{
  const now=Date.parse("2026-10-25T00:08Z");
  const rows=["00:00","00:15","00:30","01:00"].map((time,i)=>({date:"2026-10-25T"+time+"Z",value:[0,.16,-.21,.7][i]}));
  const spot={value:100,quarters:rows,today:[{value:.8,date:"2026-10-25T01:00Z"}]};
  const power=energyData(null,spot,now);
  assert.equal(power.price,0);assert.equal(power.cheapest.value,-.21);
  assert.match(power.current.label,/UTC\+2/);assert.match(power.quarters[3].label,/UTC\+1/);
  assert.equal(energyData(null,spot,now+45*60000).price,null);
  assert.equal(energyData(null,spot,now+86400000).price,null);
  assert.match(priceTime(Date.parse("2026-03-29T01:00Z")),/^03[.:]00/);
});

test("HA measurements stay separate from prices, malformed times and swapped days",()=>{
  const now=Date.parse("2026-12-01T23:15Z");
  const state={state:"0",attributes:{friendly_name:"Forbrug",unit_of_measurement:"kWh"}};
  const spot={quarters:[{date:"2026-12-01T23:15Z",value:1.04}]};
  const power=energyData(state,spot,now);
  assert.equal(power.sensor.value,0);assert.equal(power.price,1.04);
  const own=energyData({state:"-1",attributes:{unit_of_measurement:"øre/kWh",today:[1,0,3]}},spot,now);
  assert.equal(own.price,-1);assert.equal(own.unit,"øre/kWh");assert.equal(own.hourly.length,3);
  assert.equal(own.cheapest,null);
  assert.equal(energyData({state:"  "},spot,now).price,1.04);
  const rows=[null,{}, {date:"2026-12-01T22:59Z",value:3},{date:"bad",value:0},
    {start:"2026-12-02T00:15+01:00",price:-1},{date:"2026-12-02T00:30",value:2}];
  assert.deepEqual(normalizeRows(rows,now).map(row=>row.value),[-1]);
});

test("reject incomplete, expired and non-product offers",()=>{
  const today="2026-12-04";
  const item={name:"Pærer",price:"22.80",image:"https://offers.test/image.png",valid_from:today,valid_until:today};
  assert.equal(activeOffer(item,today),item.image);
  for(const patch of [{name:" "},{price:null},{price:true},{price:"0x12"},{price:0},{price:"NaN"},{price:-1},
      {image:"https://offers.test/"},{image:"https://user@offers.test/image.png"},{image:item.image+".pdf"},
      {valid_from:"2026-12-05"},{valid_from:"2026-02-29"},{valid_until:"2026-12-03"},{valid_until:""}])
    assert.equal(activeOffer({...item,...patch},today),null);
});

const executablePath=process.env.TLB_CHROMIUM;
test("panel prices, details, decoded products, search, partial failures and midnight rollover",{skip:!executablePath},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1024,height:600},timezoneId:"America/New_York"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(7500);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(/^\/[\w-]+\.js$/.test(path))return route.fulfill({contentType:"text/javascript",
      body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    if(path==="/pear.png")return route.fulfill({contentType:"image/png",
      body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")});
    return route.fulfill({status:404,body:""});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.clock.setFixedTime(new Date("2026-12-04T22:48:00Z"));
  await page.evaluate(async()=>{
    await import("/display.js");
    const widgets=["wall-prices","wall-offers"].map((kind,i)=>({kind,x:i*50,y:0,w:50,h:100,z:2,priceRegion:"DK2"}));
    const item={name:"Pærer",image:"https://board.test/pear.png",price:18.75,valid_from:"2026-12-04",valid_until:"2026-12-04"};
    window.calls=[];
    window.panel=document.createElement("tiny-liveboard-panel");document.body.append(panel);
    panel.hass={user:{id:"local",is_admin:false},states:{},config:{time_zone:"America/New_York"},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type==="tiny_liveboard/get")return {profiles:{},dockNews:"no",widgets};
        if(msg.type==="tiny_liveboard/wall_prices")return {electricity:{zone:"DK2",value:28,
          quarters:[{date:"2026-12-04T22:45:00Z",value:-.18}]}};
        if(msg.type==="tiny_liveboard/offers"){
          if(msg.retailer==="lidl")throw Error("offline");
          if(msg.retailer==="rema")return {items:[item,item,{...item,name:"Udløbet",valid_until:"2026-12-03"},
            {...item,name:"Mangler billede",image:"https://board.test/no.png"}]};
          return {items:[]};
        }
        return [];
      }};
  });
  await page.getByText("Se energicenter").click();
  const dialog=page.locator("dialog.wall-detail");
  await dialog.getByText(/Dansk tid · 23[.:]45/).waitFor();
  assert.match(await dialog.textContent(),/-0,18 kr\.\/kWh/);
  await dialog.getByText("Alle kvarterer i dag").click();
  await dialog.getByText("× Luk").click();
  await page.getByText("Se alle tilbud").click();
  await dialog.getByText("Pærer",{exact:true}).waitFor();
  await dialog.getByText(/En tilbudskilde er utilgængelig/).waitFor();
  await dialog.getByText("Mangler billede",{exact:true}).waitFor({state:"detached"});
  assert.equal(await dialog.locator(".wall-offer-row").count(),1);
  assert.match(await dialog.textContent(),/18,75 kr\./);
  assert.equal(await dialog.locator("a").count(),0);
  await dialog.getByLabel("Søg efter en vare").fill("mælk");
  await dialog.getByText(/Ingen varer matcher/).waitFor();
  await dialog.getByLabel("Søg efter en vare").fill("");
  await dialog.getByText("Pærer",{exact:true}).waitFor();
  await page.clock.setFixedTime(new Date("2026-12-04T23:00:00Z"));
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await dialog.getByText(/Ingen gyldige tilbud/).waitFor();
  await dialog.getByText(/Ingen bekræftet elpris/).waitFor({state:"attached"});
  assert.equal(await dialog.locator(".wall-offer-row").count(),0);
  assert.ok(await page.evaluate(()=>calls.some(c=>c.type.endsWith("/wall_prices")&&c.region==="DK2")));
  assert.deepEqual(errors,[]);
});
