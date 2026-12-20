import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("morning preset renders Work4 cards in the real panel using filtered news and explicit HA controls",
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
    if(path==="/pic.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="teal"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.clock.setFixedTime(new Date("2026-12-20T08:31:00Z"));
  await page.evaluate(async()=>{
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const items=[{title:"Valgt artikel",image:"https://board.test/pic.svg",
      url:"https://board.test/valgt",body:"Kun denne kildes nyhedsindhold",publisher:"Valgt"}];
    const {theme,...patch}=buildBoardTemplate("morning-dk",{widgets:[
      {kind:"news",morningNews:true,newsFeeds:["valgt"]},
      {kind:"news",newsFeeds:["bjælke"]},
      {kind:"wall-morning-controls",wallDevices:["light.valgt","sensor.temp","light.mangler"]},
    ]},{orientation:innerWidth<600?"portrait":"landscape",weatherEntity:"weather.home"});
    window.panel=document.createElement("tiny-liveboard-panel");
    window.calls=[];
    const data={...theme,...patch,profiles:{},autoReturn:0};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{
        "weather.home":{state:"cloudy",last_updated:new Date().toISOString(),attributes:{
          temperature:2,temperature_unit:"°C",humidity:92,wind_speed:6,wind_speed_unit:"m/s",pressure:1018,pressure_unit:"hPa"}},
        "light.valgt":{state:"off",attributes:{friendly_name:"Valgt lys"}},
        "light.udeladt":{state:"on",attributes:{friendly_name:"Udeladt lys"}},
        "sensor.temp":{state:"21",attributes:{friendly_name:"Temperatur",unit_of_measurement:"°C"}},
      },services:{light:{toggle:{}}},connection:{connected:true,addEventListener(){},removeEventListener(){},subscribeMessage:async(fn,req)=>{
        fn({forecast:req.forecast_type==="hourly"?[]:Array.from({length:7},(_,i)=>({
          datetime:new Date(Date.now()+i*86400000).toISOString(),temperature:2+i,condition:"cloudy"
        }))});
        return ()=>{};
      }},
      callService:async(...args)=>calls.push(args),
      callWS:async ({type,feeds})=>{
        if(type==="tiny_liveboard/get")return data;
        if(type==="tiny_liveboard/calendar")return {items:[{
          title:"Projektmøde med en ekstra lang aftaletitel der skal kunne ombrydes",startDay:"2026-12-20",
          when:Date.parse("2026-12-20T10:00:00Z")/1000,until:Date.parse("2026-12-20T11:00:00Z")/1000
        }]};
        if(type==="tiny_liveboard/wall_prices")return {
          electricity:{zone:"DK2",quarters:[{date:"2026-12-20T08:30:00Z",value:1.28}]},
          fuel:{value:13.49,name:"Prøvestation"}
        };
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
  const agenda=page.locator('[data-kind="calendar"][data-morning-summary]');
  const energy=page.locator('[data-kind="wall-prices"][data-morning-summary]');
  const weather=page.locator('[data-kind="wall-weather"][data-morning-summary]');
  await page.waitForFunction(()=>panel.board.agendaState?.items?.length===1);
  await page.evaluate(()=>panel.board.refreshAgendaWidgets());
  await agenda.locator(".agenda-row time").waitFor();
  assert.deepEqual(await agenda.locator("button").evaluateAll(els=>els.map(el=>el.getAttribute("aria-label")||el.textContent)),["Åbn kalender"]);
  assert.ok(await agenda.locator(".agenda-row").evaluate(el=>{
    const row=el.getBoundingClientRect(),card=el.closest(".widget-content").getBoundingClientRect();
    return row.bottom<=card.bottom+1;
  }));

  assert.match(await agenda.locator(".agenda-row span").textContent(),/lang aftaletitel/);
  await weather.getByText("Luftfugtighed").waitFor();
  await weather.getByText("92 %",{exact:true}).waitFor();
  await weather.getByText("Kilden leverer ingen timeprognose.").waitFor();
  assert.equal(await weather.locator(".wall-morning-hours .wall-day").count(),0);
  assert.equal(await weather.locator(".wall-morning-days .wall-day").count(),7);
  assert.ok(await weather.locator(".wall-morning-days .wall-day").last().evaluate(el=>{
    const scroller=el.closest(".widget-content"),original=scroller.scrollTop;
    if(el.getBoundingClientRect().bottom>scroller.getBoundingClientRect().bottom+1)
      scroller.scrollTop=scroller.scrollHeight;
    const rect=el.getBoundingClientRect(),card=scroller.getBoundingClientRect();
    const visible=rect.top>=card.top-1&&rect.bottom<=card.bottom+1;
    scroller.scrollTop=original;
    return visible;
  }));
  await energy.getByText(/1,28/).waitFor();
  await energy.getByText(/13,49/).waitFor();
  for(const card of [agenda,energy,weather]){
    assert.ok(await card.locator(".widget-content").evaluate(el=>el.clientWidth>0&&el.clientHeight>0&&el.scrollWidth<=el.clientWidth+1));
  }
  if(process.env.TLB_MORNING_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_MORNING_CAPTURE_DIR+"/morning-"+width+".png"});
  if(process.env.TLB_MORNING_CAPTURE)await page.screenshot({path:process.env.TLB_MORNING_CAPTURE});
  await news.getByRole("button",{name:/Valgt artikel/}).click();
  await page.locator("dialog.news-article-reader").getByRole("heading",{name:"Valgt artikel"}).waitFor();
  await page.keyboard.press("Escape");
  const launch=controls.getByRole("button",{name:/Hurtigvalg/});
  if(await launch.count())await launch.click();
  const surface=await launch.count()?page.locator("dialog[open]"):controls;
  await surface.getByRole("button",{name:/Valgt lys/}).click();
  assert.deepEqual(await page.evaluate(()=>calls),[["light","toggle",{entity_id:"light.valgt"}]]);
  assert.equal(await surface.getByRole("button",{name:/Temperatur/}).isEnabled(),false);
  assert.equal(await surface.getByText("Udeladt lys").count(),0);
  assert.equal(await surface.getByText("light.mangler").count(),0);
  await page.evaluate(()=>{panel.board.previewMode=true;panel.board.refresh()});
  if(await launch.count()){
    if(!await page.locator("dialog[open]").count())await launch.click();
    assert.equal(await page.locator("dialog[open]").getByRole("button",{name:/Valgt lys/}).isEnabled(),false);
    await page.keyboard.press("Escape");
  }else assert.equal(await controls.getByRole("button",{name:/Valgt lys/}).isEnabled(),false);
  const [n,c]=await Promise.all([news.boundingBox(),controls.boundingBox()]);
  assert.ok(n&&c&&n.y+n.height<=c.y+1&&n.height>0&&c.height>0);
  assert.deepEqual(failures,[]);
  await page.close();
  }
});
