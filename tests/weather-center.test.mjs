import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {currentWeather,forecastRows,observationAge} from "../custom_components/tiny_liveboard/frontend/weather-data.js";
import {localWeather,mergeDmiWeather} from "../custom_components/tiny_liveboard/frontend/wall.js";

const now=Date.now(),stamp=offset=>new Date(now+offset).toISOString();
test("observation time, valid zero and missing attributes",()=>{
  const base={state:"rainy",attributes:{temperature:0,humidity:101,wind_speed:-1,temperature_unit:"°C"},last_updated:stamp(-7200001)};
  assert.equal(observationAge(stamp(-7200000),now),"fresh");
  for(const time of [base.last_updated,stamp(300001),"bad"]){
    const stale=currentWeather({...base,last_updated:time},now);
    assert.ok(stale.message);
    assert.equal(stale.condition,undefined);
    assert.deepEqual(stale.attrs,{temperature_unit:"°C"});
  }
  for(const state of ["","unavailable","unknown",null])assert.equal(currentWeather({...base,state,last_updated:stamp(0)}).attrs.temperature,undefined);
  const recent=currentWeather({...base,last_reported:stamp(0)},now);
  assert.deepEqual(recent.attrs,{temperature:0,temperature_unit:"°C"});
  assert.match(currentWeather({...base,last_updated:undefined}).message,/ukendt/);
});
test("local sensors and DMI fill only trustworthy measurements",()=>{
  const local=(state,last_updated)=>localWeather({temperature:9},{states:{a:{state,last_updated,attributes:{unit_of_measurement:"°C"}}}},{weatherSensor_temperature:"a"});
  for(const value of [" ","unknown",null,false,Infinity])assert.equal(local(value,stamp(0)).attrs.temperature,9);
  assert.equal(local(1,stamp(-7300000)).attrs.temperature,9);
  assert.equal(local(0,stamp(0)).attrs.temperature,0);
  for(const observed of [stamp(3600000),stamp(-7300000),null,"bad"])
    assert.deepEqual(mergeDmiWeather({},{temp_dry:{observed,value:5}}).used,[]);
  const rows={temp_dry:{observed:stamp(0),value:5}};
  assert.equal(mergeDmiWeather({temperature:0},rows).attrs.temperature,0);
  assert.equal(mergeDmiWeather({temperature:" "},rows).attrs.temperature,5);
});
test("local midnight, expired rows and impossible rain probabilities",()=>{
  const now=Date.parse("2026-03-28T23:15:00Z");
  const rows=[null,{}, {datetime:"2026-03-28T12:00Z"},{datetime:"2026-03-28T23:00Z",precipitation_probability:0},
    {datetime:"2026-03-29T04:00Z",precipitation_probability:104}];
  for(const type of ["daily","hourly"])assert.deepEqual(forecastRows(rows,type,"Europe/Copenhagen",now).map(row=>row.precipitation_probability),[0,undefined]);
});
const executablePath=process.env.TLB_CHROMIUM;
test("weather card, status, detail, icons, failed subscriptions and DMI radar lifecycle",{skip:!executablePath},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("https://board.test/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/")return route.fulfill({contentType:"text/html",body:"<body><main></main><footer></footer></body>"});
    if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/");
  await page.evaluate(async()=>{
    window.m=await import("/wall.js");
    window.widget={kind:"wall-weather",entity:"weather.home",design:{weatherIconPack:"color",weatherDetailPack:"neon",weatherBackground:"animated"}};
    window.state={state:"sunny",attributes:{temperature:0,temperature_unit:"°C"},last_updated:new Date().toISOString()};
    window.failure=false;window.stops=0;
    window.board={newsProfileName:()=>"",showDashboardDialog(d){document.body.append(d);d.showModal();d.onclose=()=>d.remove()},
      _hass:{config:{time_zone:"Europe/Copenhagen"},states:{"weather.home":state,"sun.sun":{state:"below_horizon"}},
        connection:{subscribeMessage(fn){
          if(failure)throw Error("offline");
          fn({forecast:[null,{datetime:new Date(Date.now()+3600000).toISOString(),temperature:3,condition:"rainy",precipitation_probability:0}]});
          return Promise.resolve(()=>stops++);
        }},
        callWS:async({type})=>{
          if(failure)throw Error("offline");
          if(type.endsWith("radar_frames"))return {frames:[{id:"scan",datetime:new Date().toISOString(),stale:true}]};
          if(type.endsWith("radar_image"))return {png:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="};
          return {};
        }}};
    window.draw=()=>{
      const main=document.querySelector("main");main.replaceChildren();m.paintWallTile(main,board,widget);
      m.paintWallStatus(document.querySelector("footer"),board,widget,true);
    };
    draw();
  });
  assert.equal(await page.locator("main").getAttribute("data-tl-condition"),"clear-night");
  assert.match(await page.locator("main").textContent(),/0°C/);
  assert.match(await page.locator("footer").textContent(),/0°C/);
  await page.locator("main .wall-day .tl-wx-rain").first().waitFor({state:"attached"});
  await page.evaluate(()=>m.openWallView(board,widget.kind,widget));
  await page.locator(".wall-weather-now [data-pack=neon] svg").waitFor();
  await page.locator(".wall-chart-weather").waitFor();
  assert.equal(await page.evaluate(()=>stops),2);
  await page.getByText("Radar",{exact:true}).click();
  await page.getByText(/Forældede data/).waitFor();
  assert.equal(await page.locator(".tl-radar img").evaluate(img=>img.naturalWidth),1);
  await page.locator("header button").getByText("Vejrudsigt",{exact:true}).click();
  assert.equal(await page.locator(".tl-radar").count(),0);
  await page.evaluate(()=>{
    state.last_updated="2020-01-01T00:00:00Z";failure=true;board.wallForecasts.clear();draw();
    document.querySelector(".wall-weather-tabs button").click();
  });
  await page.locator("dialog").getByText(/ingen døgnprognose/).waitFor();
  assert.match(await page.locator("main").textContent(),/Forældede/);
  assert.doesNotMatch(await page.locator("body").textContent(),/0°C|3°C/);
  await page.getByText("Radar",{exact:true}).click();
  await page.getByText(/DMI-radar er utilgængelig/).waitFor();
  await page.getByText("× Luk").click();
  await page.locator("dialog").waitFor({state:"detached"});
  await page.evaluate(()=>{state.state="unavailable";widget.design.radarHide=true;draw();m.openWallView(board,widget.kind,widget)});
  assert.match(await page.locator("main").textContent(),/utilgængeligt/);
  assert.equal(await page.getByText("Radar",{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
});
