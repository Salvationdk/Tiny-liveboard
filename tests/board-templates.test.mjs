import {fitBoardCameras,overviewCameraInset} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import test from "node:test";
import assert from "node:assert/strict";
import {boardTemplates,buildBoardTemplate} from "../custom_components/tiny_liveboard/frontend/board-templates.js";
globalThis.location={search:""};
const {widgetConfigured}=await import("../custom_components/tiny_liveboard/frontend/widgets.js");

const overlaps=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const inBounds=r=>r.x>=0&&r.y>=0&&r.w>=3&&r.h>=3&&r.x+r.w<=100&&r.y+r.h<=100;
const visible=patch=>Object.entries(patch.layout).filter(([id])=>patch.visibility[id]).map(([,box])=>box);

test("twelve templates keep cameras and cards in bounds; only the morning inset overlaps intentionally",()=>{
 assert.equal(boardTemplates.length,12);
 assert.equal(new Set(boardTemplates.map(t=>t.id)).size,12);
 for(const {id} of boardTemplates){
  for(const orientation of ["landscape","portrait"]){
   for(const base of [{},{camera0:"camera.front"},{camera1:"camera.back"},
     {camera0:"camera.front",camera1:"camera.back"}]){
    for(const includeNews of [false,true]){
     const p=buildBoardTemplate(id,base,{orientation,includeNews,weatherEntity:"weather.home"});
     assert.ok(Object.values(p.layout).every(r=>inBounds(r)&&r.w>=10&&r.h>=10));
     assert.ok(p.widgets.every(r=>inBounds(r)&&widgetConfigured(r)));
     const ids=Object.keys(p.visibility).filter(id=>p.visibility[id]);
     const inset=overviewCameraInset(p.layout,ids);
     if(id==="morning-dk"&&ids.length===2){
      assert.deepEqual(inset,{primary:"c0",secondary:"c1"});
      assert.ok(visible(p).every(r=>p.widgets.every(w=>!overlaps(r,w))));
      assert.ok(p.widgets.every((r,i)=>p.widgets.slice(i+1).every(s=>!overlaps(r,s))));
      assert.equal(p.widgets.some(w=>w.kind==="news"),id!=="standby"&&(includeNews||id==="news-center"));
      assert.equal(p.dockNews,"no");
      continue;
     }
     assert.equal(inset,null);
     const boxes=[...visible(p),...p.widgets];
     assert.ok(boxes.every((r,i)=>boxes.slice(i+1).every(s=>!overlaps(r,s))),id+" "+orientation);
     const fitted=fitBoardCameras(p.layout,ids,p.widgets);
     const actual=[...ids.map(id=>fitted[id]),...p.widgets];
     assert.ok(actual.every((r,i)=>actual.slice(i+1).every(s=>!overlaps(r,s))),id+" after fitting "+orientation);
     assert.equal(p.widgets.some(w=>w.kind==="news"),id!=="standby"&&(includeNews||id==="news-center"));
     assert.equal(p.widgets.filter(w=>w.kind==="calendar"||w.kind==="wall-weather").every(w=>w.fullscreen),true);
     assert.equal(p.dockNews,"no");
    }
   }
  }
 }
});

test("camera template never restores hidden or removed cameras or copies device credentials",()=>{
 const base={camera0:"camera.front",camera1:"camera.back",stream0:"local source",accessUsers:"private",
  captureUsers:"private",screens:{wall:"Dag"},schedules:[{screen:"wall",profile:"Nat"}],
  elementSettings:{c0:{removed:true},c1:{hidden:true}},visibility:{c0:true,c1:true}};
 const p=buildBoardTemplate("camera-agenda",base);
 assert.deepEqual(p.visibility,{c0:false,c1:false});
 assert.ok(p.widgets.some(w=>w.kind==="calendar"&&w.w>50));
 assert.deepEqual(Object.keys(p).sort(),["dockNews","layout","visibility","widgets"]);
 assert.equal(JSON.stringify(p).includes("private"),false);
 assert.deepEqual(buildBoardTemplate("camera-agenda",{camera0:"camera.front",visibility:{c0:false}}).visibility,
  {c0:false,c1:false});
 assert.deepEqual(buildBoardTemplate("camera-agenda",{camera1:"camera.back"}).visibility,{c0:false,c1:true});
 assert.deepEqual(buildBoardTemplate("camera-agenda",{go2rtc:"https://camera.example",streamName0:"entrance"}).visibility,
  {c0:true,c1:false});
 assert.deepEqual(buildBoardTemplate("weather-focus",{camera0:"camera.front",camera1:"camera.back"}).visibility,
  {c0:false,c1:false});
});

test("weather and news use real optional configuration and no new active feed by default",()=>{
 const cfg={news:"existing source text",widgets:[{kind:"news",newsFeeds:["dr.dk",1,"A".repeat(65)],
  newsSpeed:500,newsDirection:"invalid"}]};
 const p=buildBoardTemplate("weather-focus",cfg,{weatherEntity:"camera.front"});
 assert.equal(p.widgets.find(w=>w.kind==="wall-weather").entity,"");
 const news=p.widgets.find(w=>w.kind==="news");
 assert.deepEqual(news.newsFeeds,["dr.dk"]);
 assert.equal(news.newsSpeed,300);
 assert.equal(news.newsDirection,"left");
 assert.equal(news.y+news.h,100);
 assert.equal(buildBoardTemplate("today").widgets.some(w=>w.kind==="news"),false);
 assert.equal(buildBoardTemplate("today",cfg,{includeNews:false}).widgets.some(w=>w.kind==="news"),false);
 assert.equal(buildBoardTemplate("today",{dockNews:"yes"}).widgets.some(w=>w.kind==="news"),true);
});

test("each build returns a fresh editable patch without changing the prior draft or template",()=>{
 const draft={widgets:[{kind:"news",newsFeeds:["example"]}],profiles:{saved:{layout:{}}}};
 const prior=JSON.stringify(draft);
 const first=buildBoardTemplate("today",draft);
 first.widgets.at(-1).newsFeeds.push("extra");
 first.layout.c0.x=25;
 const second=buildBoardTemplate("today",draft);
 assert.equal(JSON.stringify(draft),prior);
 assert.deepEqual(second.widgets.at(-1).newsFeeds,["example"]);
 assert.notEqual(second.layout.c0.x,first.layout.c0.x);
 assert.equal(buildBoardTemplate("constructor",draft),null);
});

test("two Danish reference layouts are structurally distinct and only use configured visible sources",()=>{
 const base={camera0:"camera.front",camera1:"camera.back"};
 const first=buildBoardTemplate("morning-dk",base);
 const mist=buildBoardTemplate("morning-mist",base);
 assert.equal(mist.layout.c0.w,mist.layout.c1.w);
 assert.equal(mist.layout.c0.y,mist.layout.c1.y);
 assert.ok(mist.layout.c0.x+mist.layout.c0.w<mist.layout.c1.x);
 assert.ok(first.layout.c0.w>first.layout.c1.w*2);
 assert.ok(first.layout.c1.x+first.layout.c1.w<first.layout.c0.x+first.layout.c0.w);
 assert.ok(first.layout.c1.y+first.layout.c1.h<first.layout.c0.y+first.layout.c0.h);
 for(const id of ["morning-dk","morning-mist"]){
  const one=buildBoardTemplate(id,{...base,visibility:{c0:false}});
  assert.deepEqual(one.visibility,{c0:false,c1:true});
  assert.equal(overviewCameraInset(one.layout,["c1"]),null);
  assert.equal(one.layout.c1.x,1);
 }
 const boxes={c0:{x:1,y:2,w:30,h:30},c1:{x:20,y:12,w:30,h:30}};
 assert.equal(overviewCameraInset(boxes,["c0","c1"]),null);
 assert.equal(overviewCameraInset({c0:boxes.c0,c1:boxes.c0},["c0","c1"]),null);
 assert.deepEqual(overviewCameraInset({c0:first.layout.c1,c1:first.layout.c0},["c0","c1"]),{primary:"c1",secondary:"c0"});
});

test("reloading a morning template keeps the selected card feeds distinct from the footer",()=>{
 const base={widgets:[{kind:"news",morningNews:true,newsFeeds:["Billedkort"]},
    {kind:"news",newsFeeds:["Bjælke"]},{kind:"wall-morning-controls",wallDevices:["sensor.valid","script.no"]}]};
 const p=buildBoardTemplate("morning-dk",base);
 const n=p.widgets.filter(w=>w.kind==="news");
 assert.deepEqual(n.find(w=>w.morningNews).newsFeeds,["Billedkort"]);
 assert.deepEqual(n.find(w=>!w.morningNews).newsFeeds,["Bjælke"]);
 assert.deepEqual(p.widgets.find(w=>w.kind==="wall-morning-controls").wallDevices,["sensor.valid"]);
 const mist=buildBoardTemplate("morning-mist",base);
 assert.deepEqual(mist.widgets.find(w=>w.morningNews).newsFeeds,["Billedkort"]);
 assert.deepEqual(mist.widgets.find(w=>w.kind==="news"&&!w.morningNews).newsFeeds,["Bjælke"]);
 assert.equal(buildBoardTemplate("morning-mist",base,{includeNews:false}).widgets.some(w=>w.kind==="news"),false);
});

test("radar is separately editable in Dansk morgenoverblik without camera overlap or forced sources",()=>{
 for(const orientation of ["landscape","portrait"]){
   const base={camera0:"camera.front",camera1:"camera.back"};
   const p=buildBoardTemplate("morning-dk",base,{orientation});
   const radar=p.widgets.find(w=>w.kind==="wall-radar");
   const weather=p.widgets.find(w=>w.kind==="wall-weather");
   assert.equal(radar.fullscreen,true);
   assert.equal(radar.entity,undefined);
   assert.ok(weather.x+weather.w<radar.x);
   const main=p.layout.c0;
   assert.ok(main.x+main.w<=radar.x||main.y+main.h<=radar.y);
   assert.ok(!buildBoardTemplate("morning-mist",base,{orientation}).widgets.some(w=>w.kind==="wall-radar"));
 }
});
test("center layouts reuse chosen sources without introducing extra controls",()=>{
 const base={widgets:[
  {kind:"wall-morning-controls",hidden:true,wallDevices:["switch.hidden"]},
  {kind:"wall-morning-controls",wallDevices:["light.lounge","script.bad"]},
  {kind:"news",morningNews:true,newsFeeds:["local"]},
  {kind:"news",newsFeeds:["ticker"]}
 ]};
 const smart=buildBoardTemplate("smart-center",base);
 assert.deepEqual(smart.widgets.find(w=>w.kind==="wall-morning-controls").wallDevices,["light.lounge"]);
 const news=buildBoardTemplate("news-center",base);
 assert.deepEqual(news.widgets.filter(w=>w.kind==="news").map(w=>w.newsFeeds),[["local"]]);
 assert.equal(buildBoardTemplate("energy-center",base).theme.boardTheme,"emeraldTech");
});


test("Morgendis separates selected home states from Lovelace or quick controls without modifying the draft",()=>{
 const base={widgets:[
  {kind:"wall-morning-controls",hidden:true,wallDevices:["sensor.hidden"]},
  {kind:"wall-morning-controls",wallDevices:["sensor.room","light.hall","script.never"]},
  {kind:"wall-status",wallDevices:["sensor.power","switch.hall","sensor.room"]},
  {kind:"lovelace",hidden:true,card:{type:"entities",entities:["sensor.hidden"]}},
  {kind:"lovelace",title:"Mit kort",card:{type:"entities",entities:["switch.hall"]}},
 ]};
 const prior=JSON.stringify(base);
 for(const orientation of ["landscape","portrait"]){
   const {widgets}=buildBoardTemplate("morning-mist",base,{orientation});
   const home=widgets.find(w=>w.title==="Hjemmet"),calendar=widgets.find(w=>w.kind==="calendar");
   const controls=widgets.find(w=>w.kind==="lovelace"),headlines=widgets.find(w=>w.morningNews);
   assert.deepEqual(home.wallDevices,["sensor.room","sensor.power"]);
   assert.deepEqual(controls.card.entities,["switch.hall"]);
   assert.ok(home.y<controls.y||home.x<calendar.x&&calendar.x<controls.x);
   assert.ok(headlines.y>=controls.y+controls.h);
   controls.card.entities.push("light.changed");
 }
 assert.equal(JSON.stringify(base),prior);
 const without=buildBoardTemplate("morning-mist",{widgets:base.widgets.slice(0,4)});
 assert.deepEqual(without.widgets.find(w=>w.title==="Hurtigvalg").wallDevices,["light.hall","switch.hall"]);
 assert.equal(without.widgets.some(w=>w.kind==="lovelace"),false);
 const twice=buildBoardTemplate("morning-mist",without);
 assert.deepEqual(twice.widgets.find(w=>w.title==="Hurtigvalg").wallDevices,["light.hall","switch.hall"]);
});

test("standby adds one editable clock and never carries cameras, ticker or draft changes",()=>{
 const source={camera0:"camera.private",camera1:"camera.back",widgets:[{kind:"news",newsFeeds:["old"]}],
   profiles:{existing:{title:"Keep"}}};
 const old=JSON.stringify(source);
 const patch=buildBoardTemplate("standby",source,{orientation:"portrait",weatherEntity:"weather.home",includeNews:true});
 assert.deepEqual(patch.visibility,{c0:false,c1:false});
 assert.deepEqual(patch.widgets.map(w=>[w.kind,w.clockStyle,w.entity]),[["clock","standby","weather.home"]]);
 assert.equal(patch.dockNews,"no");
 assert.equal(patch.theme.boardTheme,"midnight");
 assert.equal(buildBoardTemplate("standby",source,{weatherEntity:"camera.private"}).widgets[0].entity,"");
 assert.equal(JSON.stringify(source),old);
});
