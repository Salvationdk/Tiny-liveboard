import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {profileDay} from "../custom_components/tiny_liveboard/frontend/time-profile-card.js";
import {boardReadModel} from "../custom_components/tiny_liveboard/frontend/board-layout.js";

const days=[0,1,2,3,4,5,6];
const config={profiles:{Morgen:{},Dag:{},Aften:{},Nat:{}},screens:{wall:"Nat"},
 schedules:[["Morgen","05:30","09:00"],["Dag","09:00","17:00"],["Aften","17:00","22:30"],["Nat","22:30","05:30"]]
 .map(([profile,start,end])=>({screen:"wall",profile,start,end,days}))};

test("TimeSwitch keeps the overnight profile until the next real change",()=>{
 const model=boardReadModel(config);
 const plan=profileDay(model,"wall",new Date("2026-12-20T22:54:00Z"),"Europe/Copenhagen");
 assert.equal(plan.current.name,"Nat");
 assert.equal(plan.rows.length,4);
 assert.equal(plan.slots.length,5);
 assert.equal(plan.rows[3].end,330);
 assert.equal(plan.next.offset,1);
 assert.equal(plan.next.elapsed,336);
 assert.equal(plan.next.start,330);
 assert.equal(plan.next.profile.title,"Morgen");
 assert.equal(profileDay(model,"missing",new Date(),"UTC"),null);
});
test("elapsed time accounts for both Danish clock changes, including skipped and repeated slots",()=>{
 const change=(utc,start,end)=>profileDay(boardReadModel({...config,
   schedules:[{screen:"wall",profile:"Dag",days,start,end}]}),"wall",new Date(utc),"Europe/Copenhagen").next;
 assert.equal(change("2026-03-29T00:50Z","03:15","05:00").elapsed,25);
 assert.equal(change("2026-03-29T00:50Z","02:15","03:15").start,180);
 assert.equal(change("2026-03-29T00:50Z","02:15","02:30").offset,1);
 assert.equal(change("2026-10-25T00:50Z","02:15","02:30").elapsed,25);
 assert.equal(change("2026-10-25T00:50Z","03:15","04:00").elapsed,85);
 assert.equal(profileDay(boardReadModel({...config,schedules:[]}),"wall",new Date(),"UTC").next,null);
});

test("hidden profiles and shadowed rules do not appear in the effective plan",()=>{
 const model=boardReadModel({...config,profiles:{Nat:{},Dag:{}},
   schedules:[...config.schedules,{screen:"wall",profile:"Nat",start:"10:00",end:"11:00",days}]});
 const plan=profileDay(model,"wall",new Date("2026-12-20T10:30:00Z"),"UTC");
 assert.deepEqual(plan.slots.map(s=>s.profile.title),["Nat","Dag","Nat"]);
 assert.equal(plan.next.start,1020);
});

test("Morgendis shows a real screen schedule, retains a manual override and links only admins to Studio",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
 const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
 const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1664,height:1056}});
 page.setDefaultTimeout(7500);
 const errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 await page.route("**/*",async route=>{
   const url=new URL(route.request().url()),path=url.pathname;
   if(url.origin!=="https://board.test")return route.abort();
   if(path.startsWith("/tiny-liveboard"))return route.fulfill({contentType:"text/html",body:"<!DOCTYPE html><body style='margin:0'></body>"});
    if(/^\/(photo[0-3]|front|back)\.jpg$/.test(path)&&process.env.TLB_FIXTURES)
      return route.fulfill({contentType:"image/jpeg",body:await readFile(process.env.TLB_FIXTURES+path)});
    if(path.endsWith(".jpg")||path==="/pic.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="teal"/></svg>'});
   if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
   await route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
 });
 await page.addInitScript(async base=>{
   window.addEventListener("DOMContentLoaded",async()=>{
    window.peers=[];window.sockets=[];window.calls=[];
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
     Object.assign(base,{go2rtc:"https://board.test",streamName0:"front",streamName1:"back",widgets:[
       {kind:"wall-morning-controls",wallDevices:["sensor.room_temperature","light.garden"]},
       {kind:"news",morningNews:true,newsFeeds:["headlines"]},{kind:"news",newsFeeds:["ticker"]},
     ]});
     await import("/display.js");
     const {buildBoardTemplate}=await import("/board-templates.js");
     const {theme,...patch}=buildBoardTemplate("morning-mist",base,{orientation:innerWidth<600?"portrait":"landscape",weatherEntity:"weather.home"});
     window.panel=document.createElement("tiny-liveboard-panel");
     const data={...base,...theme,...patch,_revision:1,autoReturn:0};
     panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},states:{
       "weather.home":{state:"cloudy",last_updated:new Date().toISOString(),attributes:{
         temperature:2,temperature_unit:"°C",humidity:92,wind_speed:6,wind_speed_unit:"m/s",pressure:1018,pressure_unit:"hPa"}},
       "sun.sun":{state:"below_horizon",attributes:{next_rising:new Date(Date.now()+3600000).toISOString(),
         next_setting:new Date(Date.now()+7200000).toISOString()}},
       "sensor.room_temperature":{state:"21.4",attributes:{friendly_name:"Indetemperatur",unit_of_measurement:"°C",device_class:"temperature"}},
       "light.garden":{state:"off",attributes:{friendly_name:"Havelys"}},
       "sensor.hidden":{state:"42",attributes:{friendly_name:"Ikke valgt"}},
     },services:{light:{toggle:{}}},callService:async(...args)=>calls.push(args),
       connection:{connected:true,addEventListener(){},removeEventListener(){},subscribeMessage:async()=>()=>{}},callWS:async req=>{
         if(req.type==="tiny_liveboard/get")return data;
         if(req.type==="tiny_liveboard/news")return {items:req.feeds?.includes("headlines")?
           [{title:"Valgt billednyhed",image:"https://board.test/pic.svg",url:"https://board.test/article",body:"Simuleret kilde"}]:
           [{title:"Nyhedsbjælkens egen kilde",url:"https://board.test/ticker",published:1797778200}]};
         if(req.type==="tiny_liveboard/calendar")return {items:[{title:"Lang aftale til kontrol af layoutet",
           startDay:new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Copenhagen"}).format(new Date()),
           when:Math.floor(Date.now()/1000)+60,until:Math.floor(Date.now()/1000)+3660}]};
         return [];
       }};
     document.body.append(panel);
   });
 },config);
 for(const [width,height] of [[1664,1056],[1366,768],[390,844]]){
   await page.setViewportSize({width,height});
   await page.goto("https://board.test/tiny-liveboard?screen=wall&profile=Dag");
   const card=page.locator(".time-profiles");
   const scheduleWidget=page.locator('[data-kind="wall-time-profiles"]');
   await card.locator(".profile-slot").first().waitFor();
   assert.equal(await card.locator(".profile-slot").count(),4);
   assert.equal(await card.locator("[aria-current=time]").count(),1);
   assert.match(await card.innerText(),/Vises nu · Dag/);
   assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.match(await card.innerText(),/Fast visning/);
   assert.match(await card.locator(".profile-countdown").innerText(),/Planen skifter om [0-9]+ (min|t)/);
   await page.waitForFunction(()=>[...panel.board.shadowRoot.querySelectorAll(".camera video")].filter(v=>v.currentTime>0).length===2);
   const [a,b]=await Promise.all(["#c0","#c1"].map(id=>page.locator(id).boundingBox()));
   assert.ok(Math.abs(a.width-b.width)<1&&a.height===b.height&&a.x+a.width<=b.x);
   if(width===390){
     assert.ok((await card.locator(".profile-info").boundingBox()).y<(await card.locator(".profile-slots").boundingBox()).y);
     await card.getByRole("link",{name:"Redigér tidsplan"}).scrollIntoViewIfNeeded();
     assert.ok(await scheduleWidget.locator(".widget-content").evaluate(el=>el.scrollTop>0));
     await scheduleWidget.locator(".widget-content").evaluate(el=>{el.scrollTop=0});
     const toolbar=await page.locator(".tools").boundingBox();
     for(const selector of [".wall-date",".wall-clock"]){
       const headerPart=await page.locator(selector).boundingBox();
       assert.ok(headerPart.width>0&&headerPart.x+headerPart.width<=toolbar.x);
     }
   }
   const home=page.locator('[data-title="Hjemmet"]');
   const controls=page.locator('[data-title="Hurtigvalg"]');
   const agenda=page.locator('[data-kind="calendar"]');
   const headlines=page.locator('[data-news-view="morning"]');
   const ticker=page.locator('[data-kind="news"]:not([data-news-view])');
   await home.getByText("21.4 °C",{exact:true}).waitFor();
   assert.equal(await home.getByRole("button",{name:/Indetemperatur/}).isEnabled(),false);
   assert.equal(await home.getByText("Ikke valgt").count(),0);
   await page.waitForFunction(()=>panel.board.agendaState?.items?.length===1);
   await page.evaluate(()=>panel.board.refreshAgendaWidgets());
   await agenda.getByText("Lang aftale til kontrol af layoutet").waitFor();
   await ticker.getByText("Nyhedsbjælkens egen kilde").waitFor();
   assert.ok(await ticker.locator(".widget-news-track.news-static").count());
   assert.match(await ticker.locator(".morning-news-meta").textContent(),/Uge \d+.*Nyeste/);
   assert.equal(await ticker.locator("time.morning-news-latest").getAttribute("datetime"),
     new Date(1797778200*1000).toISOString());
   if(width!==390){
     assert.match(await page.locator(".wall-mist-status").innerText(),/Online.*Dag/s);
     assert.equal(await page.locator(".wall-mist-sun span").count(),2);
   }
   const [open,clip,meta]=await Promise.all([".wall-news-open",".morning-news-window",".morning-news-meta"]
     .map(css=>ticker.locator(css).boundingBox()));
   assert.ok(open.x+open.width<=clip.x+1&&clip.x+clip.width<=meta.x+1);
   await headlines.getByText("Valgt billednyhed").waitFor();
   assert.equal(await headlines.locator("img").evaluate(img=>getComputedStyle(img).objectFit),"contain");
   const boxes=await Promise.all([home,controls,agenda,headlines,ticker,scheduleWidget].map(c=>c.boundingBox()));
   const unique=[a,b,...boxes];
   for(const [i,x] of unique.entries())for(const y of unique.slice(i+1))
     assert.ok(x.x+x.width<=y.x+1||y.x+y.width<=x.x+1||x.y+x.height<=y.y+1||y.y+y.height<=x.y+1,JSON.stringify({width,i,x,y}));
   const launcher=controls.getByRole("button",{name:/Hurtigvalg/});
   if(await launcher.isVisible())await launcher.click();
   await controls.getByRole("button",{name:/Havelys/}).click();
   assert.deepEqual(await page.evaluate(()=>calls),[["light","toggle",{entity_id:"light.garden"}]]);
   if(await launcher.isVisible())await page.keyboard.press("Escape");
   if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/mist"+width+".png"});
   if(width!==390){
     const result=await page.evaluate(async()=>{
       const board=panel.board;
       const body=board.shadowRoot.querySelector('[data-kind="wall-time-profiles"]>.widget-content');
       const {paintTimeProfiles}=await import("/time-profile-card.js");
       return ["00:01","23:59"].map(time=>{
         paintTimeProfiles(body,board,new Date("2026-12-19T"+time+":00+01:00"));
         const now=body.querySelector(".profile-now"),track=body.querySelector(".profile-track").getBoundingClientRect();
         const rect=now.getBoundingClientRect();
         const range=document.createRange();range.selectNodeContents(now);
         return [now.textContent,range.getClientRects().length,rect.left>=track.left&&rect.right<=track.right];
       });
     });
     assert.deepEqual(result,[["00:01",1,true],["23:59",1,true]]);
     await page.evaluate(()=>{panel.board.hass={...panel.board._hass,user:{id:"guest",is_admin:false}}});
     assert.equal(await card.locator("a").count(),0);
   }
 }
 await page.goto("https://board.test/tiny-liveboard?screen=wall");
 const card=page.locator(".time-profiles");
 await card.locator(".profile-countdown").waitFor();
 assert.match(await card.innerText(),/Skift om/);
 await page.evaluate(async()=>{
   const board=panel.board;
   const conn={selectProfile:async(name,apply)=>apply({})};
   await board.applyBoardSelection(conn,"Dag","Dag");
 });
 assert.match(await card.innerText(),/Manuelt valg/);
 await page.evaluate(async()=>{
   const board=panel.board;
   await board.applyBoardSelection({selectProfile:async(name,apply)=>apply({})},board.activeProfile,null);
 });
 assert.doesNotMatch(await card.innerText(),/Manuelt valg/);
 await page.evaluate(async()=>{
   const {paintTimeProfiles}=await import("/time-profile-card.js");
   const board=panel.board;
   const body=document.createElement("div");
   paintTimeProfiles(body,{...board,_hass:board._hass,cfg:{kiosk:"yes"},baseConfig:board.baseConfig});
   if(body.querySelector("a"))throw Error("kiosk link");
   paintTimeProfiles(body,{_hass:board._hass,cfg:{},baseConfig:{...board.baseConfig,schedules:[]}});
   if(body.querySelector(".profile-countdown")||!body.textContent.includes("Ingen tilgængelig"))throw Error("empty schedule");
 });
 await page.getByText("Redigér tidsplan",{exact:true}).click();
 await page.locator(".studio-week").waitFor();
 assert.equal(await page.getByLabel("Skærm til ugeplan").inputValue(),"wall");
 assert.deepEqual(errors,[]);
});
