import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("Weather center shares the existing DMI radar and shows forecast without a second request",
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
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    window.loadMorning=async(orientation,scenario)=>{
      window.panel?.remove();
      const {theme,...patch}=buildBoardTemplate("morning-dk",{}, {orientation,weatherEntity:"weather.home"});
      window.panel=document.createElement("tiny-liveboard-panel");
      const data={...theme,...patch,profiles:{},autoReturn:0};
      const canvas=document.createElement("canvas");canvas.width=160;canvas.height=120;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#123247";ctx.fillRect(0,0,160,120);
      ctx.fillStyle="#2de3a1";ctx.fillRect(90,40,20,20);
      const png=canvas.toDataURL("image/png").split(",")[1];
      const id="dk.com.202612201320.500_max.h5";
      const metadata={width:160,height:120,outlines:[[[.25,.25],[.5,.5],[.7,.3]]]};
      window.radarCalls=[];
      panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
        states:{"weather.home":{state:"cloudy",last_updated:new Date().toISOString(),attributes:{
          friendly_name:"Roskilde",temperature:2,temperature_unit:"°C",wind_speed:6,wind_speed_unit:"m/s",
          wind_bearing:220,wind_gust_speed:12,humidity:85,pressure:1018,pressure_unit:"hPa",cloud_coverage:70,uv_index:1}}},
        services:{},connection:{connected:true,addEventListener(){},removeEventListener(){},subscribeMessage:async(fn,req)=>{
          const daily=req.forecast_type==="daily";
          fn({forecast:Array.from({length:daily?10:24},(_,i)=>({
            datetime:new Date(Date.now()+i*(daily?24:1)*3600000).toISOString(),
            temperature:2+i%4,templow:-1,condition:i%2?"cloudy":"sunny",precipitation_probability:25,precipitation:i%3
          }))});
          return ()=>{};
        }},
        callWS:async ({type,profile,scan})=>{
          if(type==="tiny_liveboard/get")return data;
          if(type==="tiny_liveboard/radar_frames"){
            radarCalls.push({type,profile});if(scenario==="forbidden")throw Error("Access denied");
            return {frames:scenario==="empty"?[]:[{id,datetime:new Date(Date.now()-120000).toISOString(),stale:scenario==="stale"}]};
          }
          if(type==="tiny_liveboard/radar_image"){
            radarCalls.push({type,profile,scan});
            return {id,png,metadata};
          }
          if(type==="tiny_liveboard/news")return {items:[]};
          return [];
        }};
      document.body.append(panel);
    };
  });
  const tile=page.locator('.ha-widget[data-kind="wall-radar"]');
  const weather=page.locator('.ha-widget[data-kind="wall-weather"]');
  await page.evaluate(()=>loadMorning(innerWidth<600?"portrait":"landscape","fresh"));
  await tile.getByText(/^DMI · kl\./).waitFor();
  await weather.getByRole("button",{name:"Udvid widget til fuld skærm"}).click();
  const view=page.locator("dialog.wall-weather-detail");
  await view.locator(".wall-full-clock time").waitFor();
  assert.match(await view.locator(".wall-full-clock time").innerText(),/^\d{2}:\d{2}$/);
  assert.match(await view.locator(".wall-pressure-gauge figcaption strong").innerText(),/1.?018 hPa/);
  await view.locator(".weather-inline-map svg image").waitFor({state:"attached"});
  await view.locator(".wall-day").nth(6).waitFor();
  assert.equal(await view.locator(".wall-day:visible").count(),7);
  assert.equal(await view.locator(".wall-weather-more-days .wall-day").count(),3);
  assert.equal(await view.locator(".wall-hour").count(),12);
  await view.getByRole("heading",{name:"Vejret nu",exact:true}).waitFor();
  await view.getByRole("heading",{name:"Vindretning",exact:true}).waitFor();
  await view.locator(".wall-weather-wind").getByText("Vindstød 12 m/s",{exact:true}).waitFor();
  const selectors=[".wall-weather-now",".wall-weather-air",".wall-weather-wind",".weather-inline-radar",
    ".wall-weather-hours",".wall-weather-week",".wall-weather-rain"];
  const boxes=await Promise.all(selectors.map(s=>view.locator(s).boundingBox()));
  for(const [i,x] of boxes.entries())for(const y of boxes.slice(i+1))
    assert.ok(x.x+x.width<=y.x+1||y.x+y.width<=x.x+1||x.y+x.height<=y.y+1||y.y+y.height<=x.y+1);
  if(width>1050){
    assert.ok(boxes[0].y===boxes[3].y&&boxes[0].x<boxes[1].x&&boxes[1].x<boxes[2].x&&boxes[2].x<boxes[3].x);
    assert.ok(boxes[4].y===boxes[5].y&&boxes[4].x<boxes[5].x);
  }else assert.ok(boxes[4].y<boxes[5].y&&boxes[0].y<boxes[3].y);
  await view.getByText("Se flere dage",{exact:true}).click();
  assert.equal(await view.locator(".wall-day:visible").count(),10);
  await view.getByText("Se flere dage",{exact:true}).click();
  const tempGraph=view.getByText("Temperaturgraf · op til 48 timer",{exact:true});
  await tempGraph.click();
  await view.locator(".wall-chart-weather").waitFor();
  await tempGraph.click();
  assert.equal(await page.evaluate(()=>radarCalls.length),2);
  assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await view.evaluate(el=>{el.scrollTop=0});
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/weather"+width+".png"});
  await tile.evaluate(el=>el.hidden=true);
  await view.locator(".weather-inline-radar").waitFor({state:"hidden"});
  await view.getByRole("button",{name:"Radar",exact:true}).click();
  await view.getByRole("button",{name:"▶ Afspil"}).waitFor();
  assert.deepEqual(failures,[]);
  await page.close();
  }
});

test("Automatic weather follows current Home Assistant sources and preserves deliberate choices",async()=>{
  const {weatherEntity,wantsDmi}=await import("../custom_components/tiny_liveboard/frontend/weather-data.js");
  const now=Date.parse("2026-12-21T11:00:00Z");
  const stamp=offset=>new Date(now+offset).toISOString();
  const live={state:"cloudy",last_updated:stamp(0),attributes:{supported_features:3}};
  const states={"weather.a":live,"weather.forecast_home":{...live,last_updated:stamp(-10800000)},"weather.home":{state:"unavailable"}};
  assert.equal(weatherEntity(states,"",now),"weather.a");
  assert.equal(weatherEntity({...states,"weather.home":live},"",now),"weather.home");
  assert.equal(weatherEntity(states,"weather.home",now),"weather.home");
  assert.equal(weatherEntity({},"",now),"");
  assert.equal(wantsDmi({entity:""}),true);
  assert.equal(wantsDmi({entity:"",design:{weatherDmi:false}}),false);
  assert.equal(wantsDmi({entity:"weather.other"}),false);
  assert.equal(wantsDmi({entity:"weather.other",design:{weatherDmi:true}}),true);
});

test("Weather-only panel uses DMI observations and standalone radar without an HA entity",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://board.test/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const panel=document.createElement("tiny-liveboard-panel");
    const calls=window.requests=[];
    const canvas=document.createElement("canvas");canvas.width=80;canvas.height=40;
    const png=canvas.toDataURL("image/png").split(",")[1],id="dk.com.202612211115.500_max.h5";
    const weather={kind:"wall-weather",title:"Vejrudsigt",entity:"",x:1,y:1,w:65,h:50,z:6,fullscreen:true};
    panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{},connection:{connected:true},callWS:async req=>{
        calls.push(req.type);
        if(req.type.endsWith("/get"))return {profiles:{},widgets:[weather],autoReturn:0};
        if(req.type.endsWith("/dmi_observations"))return {temp_dry:{value:6,station:"Teststation",
          distance_km:9,observed:new Date(Date.now()-120000).toISOString()}};
        if(req.type.endsWith("/dmi_hourly_forecast"))return {source:"DMI",temperature_unit:"°C",
          rows:[{datetime:new Date(Date.now()+3600000).toISOString(),temperature:7}]};
        if(req.type.endsWith("/radar_frames"))return {frames:[{id,datetime:new Date(Date.now()-120000).toISOString()}]};
        if(req.type.endsWith("/radar_image"))return {id,png,metadata:{width:80,height:40}};
        return [];
      }};
    document.body.append(panel);
  });
  const tile=page.locator('.ha-widget[data-kind="wall-weather"]');
  await tile.getByText("6°C",{exact:true}).waitFor();
  await tile.getByRole("button",{name:"Udvid widget til fuld skærm"}).click();
  const detail=page.locator("dialog.wall-weather-detail");
  await detail.locator(".wall-weather-now").getByText("6°C",{exact:true}).waitFor();
  await detail.locator(".weather-inline-map svg image").waitFor({state:"attached"});
  await detail.getByText("Kilde: DMI · temperatur i °C fra HARMONIE",{exact:true}).waitFor();
  await detail.locator(".wall-hour-cards .wall-hour").getByText("7°C",{exact:true}).waitFor();
  await detail.getByText("Kilden leverer ingen døgnprognose.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>requests.filter(x=>x.endsWith("/dmi_observations")).length),1);
  assert.equal(await page.evaluate(()=>requests.filter(x=>x.endsWith("/dmi_hourly_forecast")).length),1);
  assert.equal(await page.evaluate(()=>requests.filter(x=>x.endsWith("/radar_frames")).length),1);
  assert.deepEqual(errors,[]);
});
