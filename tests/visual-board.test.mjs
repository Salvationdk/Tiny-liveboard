import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("morning board reloads its layout with two video streams and accessible controls",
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
    if(/^\/(photo[0-3]|front|back)\.jpg$/.test(path)&&process.env.TLB_FIXTURES)
      return route.fulfill({contentType:"image/jpeg",body:await readFile(process.env.TLB_FIXTURES+path)});
    if(/^\/product[0-5]\.svg$/.test(path)){
      const color=["#c73942","#e7a633","#61a853","#704ab4","#c18040","#147f9e"][Number(path[8])];
      return route.fulfill({contentType:"image/svg+xml",
        body:'<svg xmlns="http://www.w3.org/2000/svg" width="56" height="80"><rect x="7" y="12" width="42" height="56" rx="8" fill="'+color+'"/><path d="M12 38h32v10H12z" fill="#fff"/></svg>'});
    }
    if(path.endsWith(".jpg")||path==="/pic.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="teal"/></svg>'});
    if(!/^\/[\w-]+\.js$/.test(path))return route.fulfill({status:404,body:""});
    return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
  });
  await page.goto("https://board.test/tiny-liveboard");
  const mount=()=>page.evaluate(async()=>{
    window.peers=[];window.sockets=[];window.calls=[];window.forecastCalls=[];
    window.WebSocket=class {
      static OPEN=1;
      constructor(url){
        this.name=url.searchParams.get("src");this.readyState=1;
        sockets.push(this);setTimeout(()=>this.onopen?.(),0);
      }
      send(data){
        if(JSON.parse(data).type==="webrtc/offer")
          this.onmessage?.({data:JSON.stringify({type:"webrtc/answer",value:this.name})});
      }
      close(){this.readyState=3}
    };
    window.RTCPeerConnection=class {
      constructor(){peers.push(this)}
      addTransceiver(){}
      async createOffer(){return {sdp:"local"}}
      async setLocalDescription(offer){this.localDescription=offer}
      async setRemoteDescription({sdp}){
        this.name=sdp;
        const canvas=document.createElement("canvas");
        canvas.width=640;canvas.height=360;
        const image=new Image();
        image.src="/"+sdp+".jpg";
        const ctx=canvas.getContext("2d");
        let i=0;
        this.timer=setInterval(()=>{
          ctx.fillStyle=this.name==="front"?"red":"blue";ctx.fillRect(0,0,640,360);
          if(image.naturalWidth)ctx.drawImage(image,0,0,640,360);
          ctx.fillStyle="white";ctx.fillRect(++i%640,359,2,1);
        },50);
        const stream=canvas.captureStream(20);
        this.track=stream.getVideoTracks()[0];
        this.ontrack?.({track:this.track,streams:[stream]});
        this.connectionState="connected";this.onconnectionstatechange?.();
      }
      close(){clearInterval(this.timer);this.connectionState="closed"}
    };
    await import("/display.js");
    const {buildBoardTemplate}=await import("/board-templates.js");
    const items=[{title:"Valgt artikel",image:"https://board.test/pic.svg",
      url:"https://board.test/valgt",body:"Kun denne kildes nyhedsindhold",publisher:"Valgt"}];
    ["Valgt artikel om vindenergi i Danmark","Koldt vejr på vej til Roskilde","Nye takster på el fra januar","Kommuner styrker indsatsen"].forEach((title,i)=>items[i]={title,body:"Vind og sol leverede strøm til en stor del af landet i weekenden.",url:"https://board.test/"+i,image:"https://board.test/photo"+i+".jpg",publisher:"Prøve",published:1797733200});
    const names=["Stue lys","TV (LG)","Varme","Ventilation","Alarm","Forbrug","Aftenlys","Garage"];
    const ids=["light.stue","switch.tv","sensor.temp","fan.vent","alarm_control_panel.alarm","sensor.el","light.aften","cover.garage"];
    const {theme,...patch}=buildBoardTemplate("morning-dk",{go2rtc:"https://board.test",streamName0:"front",streamName1:"back",widgets:[
      {kind:"news",morningNews:true,newsFeeds:["valgt"]},
      {kind:"news",newsFeeds:["bjælke"]},
      {kind:"wall-morning-controls",wallDevices:ids},
    ]},{orientation:innerWidth<600?"portrait":"landscape"});
    window.panel=document.createElement("tiny-liveboard-panel");
    window.calls=[];
    const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Copenhagen"});
    const tomorrow=new Date(Date.now()+86400000).toLocaleDateString("sv-SE",{timeZone:"Europe/Copenhagen"});
    const fixture=["Danske æbler","Danske pærer","Tomater","Rugbrød","Yoghurt","Kaffe"].map((name,i)=>({
      name,price:8+i*2,image:"https://board.test/product"+i+".svg",valid_from:today,valid_until:tomorrow
    }));
    fixture.push({...fixture[0],name:"Udløbet testvare",valid_from:"2020-06-01",valid_until:"2020-06-02"});
    const radarImage=document.createElement("canvas");
    radarImage.width=140;radarImage.height=100;
    const radarPaint=radarImage.getContext("2d");
    radarPaint.fillStyle="#287ab2";radarPaint.fillRect(22,27,90,16);
    radarPaint.fillStyle="#36d29e";radarPaint.fillRect(36,37,48,20);
    const radarId="dk.com.202612201320.500_max.h5";
    const radarTime=new Date(Date.now()-120000).toISOString();
    if(!localStorage.board)localStorage.board=JSON.stringify({...theme,...patch,profiles:{},autoReturn:0,
      go2rtc:"https://board.test",streamName0:"front",streamName1:"back"});
    const data=JSON.parse(localStorage.board);
    const fake={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{
        "weather.home":{state:"cloudy",last_updated:new Date().toISOString(),attributes:{
          friendly_name:"Vejr ved huset",temperature:2,temperature_unit:"°C",apparent_temperature:-1,
          wind_speed:7.3,wind_speed_unit:"m/s",wind_bearing:210,humidity:92,pressure:1018,pressure_unit:"hPa"}},
        "sensor.moon_phase":{state:"waxing_gibbous"},
        "sun.sun":{state:"above_horizon",attributes:{next_rising:new Date(Date.now()+36000000).toISOString(),next_setting:new Date(Date.now()+7200000).toISOString()}},
        "light.valgt":{state:"off",attributes:{friendly_name:"Valgt lys"}},
        "light.udeladt":{state:"on",attributes:{friendly_name:"Udeladt lys"}},
        "sensor.temp":{state:"21",attributes:{friendly_name:"Temperatur",unit_of_measurement:"°C"}},
      },services:{light:{toggle:{}}},connection:{connected:true,addEventListener(){},removeEventListener(){},async subscribeMessage(send,request){
        if(request.type==="weather/subscribe_forecast"){
          forecastCalls.push([request.entity_id,request.forecast_type]);
          const daily=request.forecast_type==="daily",start=Date.now();
          send({forecast:Array.from({length:daily?8:9},(_,i)=>({
            datetime:new Date(start+(i+1)*(daily?86400000:3600000)).toISOString(),
            condition:i%2?"cloudy":"partlycloudy",temperature:2+i,templow:daily?-2+i:undefined,
            precipitation_probability:i*5,
          })).reverse().concat([{datetime:"invalid",temperature:999}])});
        }
        return ()=>{};
      }},
      callService:async(...args)=>calls.push(args),
      callWS:async ({type,feeds,retailer})=>{
        if(type==="tiny_liveboard/get")return data;
        if(type==="tiny_liveboard/calendar")return {items:[
          {title:"Planlægningsmøde med en længere tekst",startDay:today,when:Math.floor(Date.now()/1000)+60,until:Math.floor(Date.now()/1000)+3660},
        ]};
        if(type==="tiny_liveboard/offers")return {items:retailer==="rema"?fixture:[]};
        if(type==="tiny_liveboard/radar_frames")return {frames:[{id:radarId,datetime:radarTime}]};
        if(type==="tiny_liveboard/radar_image")return {id:radarId,png:radarImage.toDataURL("image/png").split(",")[1],
          metadata:{width:140,height:100,outlines:[[[.12,.3],[.25,.25],[.52,.6],[.81,.42],[.92,.55]]]}};

        if(type==="tiny_liveboard/news")return {items:feeds?.includes("valgt")?items:
          [{title:"Kun i bjælken",url:"https://board.test/stribe"}]};
        return [];
      }};
    ids.forEach((id,i)=>fake.states[id]={state:["on","off","21","on","disarmed","412","off","closed"][i],attributes:{friendly_name:names[i],icon:i===1?"mdi:television":undefined,device_class:i===2?"temperature":undefined,unit_of_measurement:i===2?"°C":i===5?"W":""}});
    panel.hass=fake;document.body.append(panel);
  });
  await mount();
  const clock=page.locator(".morning-clock");
  await clock.waitFor();
  const before=await clock.boundingBox();
  await page.reload();
  await mount();
  await clock.waitFor();
  const news=page.locator('.ha-widget[data-news-view="morning"]');
  const controls=page.locator('.ha-widget[data-kind="wall-morning-controls"]');
  await news.getByRole("button",{name:/Valgt artikel/}).waitFor();

  await page.waitForTimeout(600);
  assert.deepEqual(await clock.boundingBox(),before);
  await page.waitForFunction(()=>[...panel.board.shadowRoot.querySelectorAll(".camera video")]
    .filter(v=>!v.paused&&v.videoWidth&&v.currentTime>0).length===2);
  const boxes=await page.locator('#c0,.ha-widget').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));
  assert.ok(boxes.length>=10);
  boxes.forEach((a,i)=>{
    assert.ok(a.width&&a.height&&a.x>=0&&a.y>=0&&a.right<=width+1&&a.bottom<=height+1);
    for(const b of boxes.slice(i+1))
      assert.ok(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,"non-overlapping cards");
  });
  assert.match(await clock.locator("small").innerText(),/^(Man|Tir|Ons|Tor|Fre|Lør|Søn)/);
  if(width>390){
    assert.equal(await clock.locator("aside svg").count(),3);
    assert.ok(await clock.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1));
    assert.equal(await controls.locator(".grid svg").count(),8);
  }
  const weatherCard=page.locator('.ha-widget[data-kind="wall-weather"]');
  const hours=weatherCard.locator(".wall-morning-hours .wall-day"),days=weatherCard.locator(".wall-morning-days .wall-day");
  await hours.first().waitFor();
  await days.first().waitFor();
  assert.equal(await hours.count(),6);
  assert.equal(await days.count(),7);
  assert.equal(await hours.locator("time").count(),6);
  assert.ok(await hours.locator("time").evaluateAll(els=>els.every(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1)));
  assert.match(await days.first().innerText(),/2°C \/ -2°C/);
  assert.doesNotMatch(await weatherCard.innerText(),/999/);
  const initial=await page.evaluate(()=>forecastCalls.filter(([,type])=>type==="hourly").length);
  assert.equal(initial,1);
  const offers=page.locator('.ha-widget[data-kind="wall-offers"]');
  const offerRows=offers.locator(".wall-offer-row:visible");
  const next=offers.getByRole("button",{name:"Næste tilbud"});
  const previous=offers.getByRole("button",{name:"Forrige tilbud"});
  await offerRows.last().waitFor();
  await offers.getByText("Rugbrød",{exact:true}).waitFor();
  assert.equal(await offerRows.count(),4);
  assert.equal(await previous.isDisabled(),true);
  assert.equal(await offers.locator(".wall-product-image").first().evaluate(img=>getComputedStyle(img).objectFit),"contain");
  if(width===390){
    const bounds=await offerRows.first().evaluate(row=>{
      const widget=row.closest(".widget-content").getBoundingClientRect();
      const visual=row.querySelector("img.wall-product-image").getBoundingClientRect();
      const price=row.querySelector(":scope>b").getBoundingClientRect();
      return [widget.bottom,visual.bottom,price.bottom].map(Math.round);
    });
    assert.ok(bounds[1]<=bounds[0]+1&&bounds[2]<=bounds[0]+1,JSON.stringify(bounds));
  }
  const radar=page.locator(".tl-radar-card");
  await radar.locator('time[datetime]').waitFor();
  assert.equal(await radar.locator("svg").getAttribute("preserveAspectRatio"),"xMidYMid meet");
  await page.waitForFunction(()=>panel.board.agendaState?.items?.length===1);
  await page.evaluate(()=>panel.board.refreshAgendaWidgets());
  await page.locator('.ha-widget[data-kind="calendar"]').getByText("Planlægningsmøde med en længere tekst").waitFor();
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/all"+width+".png"});
  await next.click();
  await offers.getByText("Kaffe",{exact:true}).waitFor();
  assert.equal(await offerRows.count(),2);
  assert.equal(await next.isDisabled(),true);
  assert.equal(await offers.getByText("Udløbet testvare").count(),0);
  await previous.click();
  await offers.getByText("Rugbrød",{exact:true}).waitFor();
  if(width>390){
    await page.getByRole("navigation",{name:"Morgenoverblik"}).getByRole("button",{name:"Vejr",exact:true}).click();
    await page.locator("dialog.wall-weather-detail .wall-hour").first().waitFor();
    assert.equal(await page.evaluate(()=>forecastCalls.filter(([,type])=>type==="hourly").length),initial);
    await page.locator("dialog.wall-weather-detail > header").getByRole("button",{name:/Luk/}).click();
  }
  if(width===390){
    await news.getByRole("button",{name:"Næste nyhed"}).click();
    await news.getByRole("button",{name:/Koldt vejr/}).waitFor();
    await controls.locator(".launch").click();
    await controls.locator("dialog[open]").waitFor();

    await controls.getByRole("button",{name:/Stue lys/}).click();
    assert.equal(await page.evaluate(()=>calls.length),1);
    await controls.getByRole("button",{name:"Luk hurtigvalg"}).click();
  }

  assert.deepEqual(failures,[]);
  await page.close();
 }
});
