import test from "node:test";
import {visiblePanelProfile} from "../custom_components/tiny_liveboard/frontend/rotation-client.js";
import assert from "node:assert/strict";
import {boardReadModel,screenWeek,selectBoardProfile,scheduledProfile,resolveProfile,liveboardProfile,liveboardId,liveboardTitle,assignedLiveboardProfile,defaultBoardBoxes,boardScale,withLayoutDefaults,fitCameraStack,scaleWidget,cameraInsetBox} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {elementVisible,localSlot} from "../custom_components/tiny_liveboard/frontend/layout.js";
const base={screens:{kitchen:"Day"},profiles:{Day:{news:"day"},Night:{news:"night"}},schedules:[{screen:"kitchen",profile:"Night",days:[1],start:"22:00",end:"07:00"}],_revision:4};
const pick=t=>scheduledProfile(base,"kitchen",new Date(t),"Europe/Copenhagen");
test("overnight schedule uses previous weekday after midnight",()=>{
 assert.equal(pick("2026-11-23T21:00:00Z"),"Night");
 assert.equal(pick("2026-11-24T05:59:00Z"),"Night");
 assert.equal(pick("2026-11-24T06:00:00Z"),"Day");
});
test("schedule does not affect other screens",()=>assert.equal(scheduledProfile(base,"other",new Date("2026-11-23T22:00:00Z")),""));
test("profile preserves central revision",()=>assert.equal(resolveProfile(base,"Night")._revision,4));
test("unknown profile returns base",()=>assert.equal(resolveProfile(base,"constructor"),base));
test("invalid timezone falls back",()=>assert.equal(scheduledProfile(base,"kitchen",new Date(),"invalid"),"Day"));


test("default layout stacks cameras on the left and reserves the bottom for news",()=>{
 for(const [width,height] of [[390,740],[1024,700],[1920,1080]]){
  const {c0,c1}=defaultBoardBoxes(width,height,["c0","c1"]);
  assert.equal(c0.x,c1.x);
  assert.ok(c0.x+c0.w<=50&&c0.y+c0.h<c1.y&&c1.y+c1.h<92);
  assert.deepEqual(defaultBoardBoxes(width,height,["c1"]),{c1});
 }
});
test("default ticker is selectable, locked and added only once",()=>{
 const configured=withLayoutDefaults({widgets:[]});
 assert.equal(configured.dockNews,"no");
 assert.equal(configured.widgets[0].newsCalendar,true);
 assert.equal(configured.widgets[0].locked,true);
 assert.equal(configured.elementSettings.c0.locked,true);
 assert.equal(withLayoutDefaults(configured).widgets.length,1);
 assert.equal(withLayoutDefaults({dockNews:"no",widgets:[]}).widgets.length,0);
 assert.equal(withLayoutDefaults({layout:{c0:{}},elementSettings:{c0:{locked:false}}}).elementSettings.c0.locked,false);
});

test("landscape display scales controls within readable bounds",()=>{
 assert.ok(boardScale(1920,1080)>boardScale(1280,720));
 assert.ok(boardScale(800,480)<boardScale(1280,720));
 assert.equal(boardScale(480,270,90),.9);
 assert.equal(boardScale(3840,2160,150),1.8);
});

const overnight={schedule:[{days:[6],from:"22:00",to:"04:00"}]};
const zone="Europe/Copenhagen";
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-28T23:45:00Z"))),true);
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-29T01:45:00Z"))),true);
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-29T02:00:00Z"))),false);
assert.equal(elementVisible({...overnight,hidden:true},{day:6,minute:1350}),false);


test("stacked saved camera boxes share the space above a resized ticker",()=>{
 const boxes={c0:{x:.5,y:1,w:45.5,h:48.4},c1:{x:.5,y:50.5,w:45.5,h:48.4}};
 const fit=(top,visible=["c0","c1"])=>fitCameraStack(boxes,visible,[{x:0,y:top,w:100,h:100-top}]);
 for(const top of [93,84,71]){
  const {c0,c1}=fit(top);
  assert.equal(c0.h,c1.h);
  assert.ok(c0.y+c0.h<=c1.y&&c1.y+c1.h<top);
  assert.equal(c0.w,boxes.c0.w);
 }
 assert.ok(fit(93).c0.h>fit(84).c0.h);
 assert.equal(fit(84,["c1"]).c1.y,1);
 const sideBySide={...boxes,c1:{x:52,y:1,w:45.5,h:48.4}};
 assert.equal(fitCameraStack(sideBySide,["c0","c1"],[{x:0,y:90,w:100,h:10}]),sideBySide);
});


test("proportional scale resizes frame and content by the same bounded factor",()=>{
 const box={x:55,y:20,w:30,h:20};
 assert.deepEqual(scaleWidget(box,50),{w:15,h:10,y:20,scale:50});
 assert.deepEqual(scaleWidget(box,300),{w:45,h:30,y:20,scale:150});
 assert.deepEqual(scaleWidget({x:0,y:92,w:100,h:8},50,true),{w:50,h:4,y:96,scale:50});
});

test("camera inset preserves its aspect ratio and stays above the news bar",()=>{
 const area={top:10,bottom:94};
 for(const [width,height] of [[1920,1080],[1024,600],[390,844],[700,320]]){
  for(const ratio of [16/9,4/3,9/16]){
   const box=cameraInsetBox(width,height,area,ratio);
   assert.ok(box.x>=0&&box.y>=area.top&&box.x+box.w<100&&box.y+box.h<area.bottom);
   assert.ok(Math.abs((width*box.w)/(height*box.h)-ratio)<.00001);
  }
 }
 assert.equal(cameraInsetBox(0,0,area),null);
});

test("a LiveBoard URL resolves only existing, allowed profile IDs",()=>{
 const id="a".repeat(32);
 const config={...base,_liveboard_ids:{Day:id,Removed:"b".repeat(32)}};
 assert.equal(liveboardProfile(config,id),"Day");
 assert.equal(liveboardId(config,"Day"),id);
 assert.equal(liveboardProfile(config,"b".repeat(32)),"");
 assert.equal(liveboardProfile(config,"a".repeat(31)),"");
 assert.equal(liveboardProfile(config,"constructor"),"");
 assert.equal(liveboardId(config,"constructor"),"");
 assert.equal(liveboardId(base,"Night"),"");
});

test("registered devices can use the same board or different boards without changing named links",()=>{
 const day="a".repeat(32),night="b".repeat(32),first="c".repeat(32),second="d".repeat(32);
 const config={...base,_liveboard_ids:{Day:day,Night:night},
   _liveboard_assignments:{[first]:day,[second]:day}};
 assert.equal(assignedLiveboardProfile(config,first),"Day");
 assert.equal(assignedLiveboardProfile(config,second),"Day");
 config._liveboard_assignments[second]=night;
 assert.equal(assignedLiveboardProfile(config,second),"Night");
 assert.equal(scheduledProfile(config,"kitchen",new Date("2026-11-23T21:00:00Z"),"Europe/Copenhagen"),"Night");
 assert.equal(assignedLiveboardProfile(config,"constructor"),"");
 assert.equal(assignedLiveboardProfile({...config,profiles:{Day:{}}},second),"");
});

test("renaming a board only changes its displayed title across two screens",()=>{
 const day="a".repeat(32), night="b".repeat(32);
 const config={...base,_liveboard_ids:{Day:day,Night:night},
  _liveboard_titles:{[day]:"Køkken · dag"},
  _liveboard_assignments:{first:day,second:day}};
 assert.equal(liveboardTitle(config,"Day"),"Køkken · dag");
 assert.equal(liveboardTitle(config,"Night"),"Night");
 assert.equal(resolveProfile(config,"Day").news,"day");
 assert.equal(liveboardProfile(config,day),"Day");
 assert.equal(assignedLiveboardProfile(config,"first"),"Day");
 assert.equal(assignedLiveboardProfile(config,"second"),"Day");
 assert.equal(scheduledProfile(config,"kitchen",new Date("2026-11-23T21:00:00Z"),"Europe/Copenhagen"),"Night");
});

test("Studio's rename button sends only board ID, title and the checked revision",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const start=source.indexOf('const renameBoard=command("Omdøb LiveBoard"');
 const end=source.indexOf('profileSelect.addEventListener("change",()=>{titleField',start);
 assert.ok(start>=0&&end>start);
 const f=new Function("command","profileSelect","liveboardId","titleField","titleStatus","remoteEdit",
  "local","refreshProfiles","deviceBoard","paintScreens","drawSchedules","updateSelection",
  source.slice(start,end)+"\nreturn renameBoard;");
 const id="a".repeat(32),calls=[];
 const config={...base,_liveboard_ids:{Day:id}};
 const context={baseConfig:config,cfg:{_revision:4,draftMarker:"uændret"},
  _hass:{callWS:async req=>{calls.push(req);return {...config,_revision:5,_liveboard_titles:{[id]:req.title}}}}};
 const profileSelect={value:"Day"},status={},local={base_revision:4},deviceBoard={value:"",options:[{value:""}]};
 const control=(name,onclick)=>({disabled:false,onclick});
 const noop=()=>{};
 const mount=remote=>f.call(context,control,profileSelect,liveboardId,{value:" Nyt navn "},status,remote,
  local,noop,deviceBoard,noop,noop,noop);
 await mount({}).onclick();
 assert.equal(calls.length,0);
 await mount(null).onclick();
 assert.deepEqual(calls,[{type:"tiny_liveboard/rename_liveboard",board:id,title:"Nyt navn",expected_revision:4}]);
 assert.equal(context.cfg.draftMarker,"uændret");
 assert.equal(local.base_revision,5);
 assert.equal(assignedLiveboardProfile(context.baseConfig,"other"),"");
 assert.equal(liveboardTitle(context.baseConfig,"Day"),"Nyt navn");
});

test("normalized view keeps screen, device and board references distinct without storage migration",()=>{
 const day="a".repeat(32),night="b".repeat(32),orphan="c".repeat(32);
 const config={...base,_liveboard_ids:{Day:day,Night:night,Missing:orphan},
  _liveboard_titles:{[day]:"Køkken",[orphan]:"Ikke synlig"},
  _liveboard_assignments:{first:day,second:day,third:orphan},
  screens:{...base.screens,den:"Night",deleted:"Missing"}};
 const before=JSON.stringify(config);
 const m=boardReadModel(config);
 assert.deepEqual(boardReadModel(config),m);
 assert.equal(JSON.stringify(config),before);
 assert.equal(m.devices.get("first"),m.devices.get("second"));
 assert.equal(m.devices.get("first"),m.boards.get(day));
 assert.equal(m.screens.get("kitchen").fallback,m.profiles.get("Day"));
 assert.equal(m.boards.get(day).title,"Køkken");
 assert.equal(m.profiles.has("Missing"),false);
 assert.equal(m.screens.has("deleted"),false);
 assert.equal(m.devices.has("third"),false);
 assert.equal(m.boards.has(orphan),false);
 assert.equal(JSON.stringify([...m.profiles]).includes("Ikke synlig"),false);
});

test("view selection preserves the order of override, URL, plan, assigned board and format",()=>{
 const day="a".repeat(32),night="b".repeat(32);
 const model=boardReadModel({...base,profiles:{...base.profiles,"Telefon stående":{}},
  _liveboard_ids:{Day:day,Night:night},_liveboard_assignments:{registered:day}});
 const env={now:new Date("2026-11-23T21:00:00Z"),zone:"Europe/Copenhagen",
  profile:"Day",board:night,screen:"kitchen",device:"registered",auto:true,width:390,height:844};
 const p=options=>selectBoardProfile(model,{...env,...options});
 assert.deepEqual(p({studio:true}),{profile:"",boardId:"",source:"default"});
 assert.deepEqual(p({override:"Night"}),{profile:"Night",boardId:night,source:"override"});
 assert.deepEqual(p({}),{profile:"Day",boardId:day,source:"profile"});
 assert.deepEqual(p({profile:""}),{profile:"Night",boardId:night,source:"board"});
 assert.deepEqual(p({profile:"",board:"invalid"}),{profile:"Night",boardId:night,source:"schedule"});
 assert.deepEqual(p({profile:"",board:"",zone:"invalid"}),{profile:"Day",boardId:day,source:"screen"});
 assert.deepEqual(p({profile:"",board:"",screen:"unknown"}),{profile:"Day",boardId:day,source:"device"});
 assert.deepEqual(p({profile:"",board:"",screen:"",device:"unknown"}),{profile:"Telefon stående",boardId:"",source:"format"});
 assert.deepEqual(p({profile:"not allowed"}),{profile:"",boardId:"",source:"default"});
});

test("incomplete legacy configuration retains its layout without creating identifiers",()=>{
 const existing={profiles:{Day:{news:"legacy"}},screens:{kitchen:"Day",broken:"Hidden"},
  schedules:[null,{screen:"kitchen",profile:"Hidden",days:[1],start:"12:00",end:"13:00"}],
  _liveboard_ids:{Hidden:"a".repeat(32),Day:"bad"}};
 assert.deepEqual(selectBoardProfile(boardReadModel(existing),{screen:"kitchen"}),
  {profile:"Day",boardId:"",source:"screen"});
 assert.equal(resolveProfile(existing,selectBoardProfile(boardReadModel(existing),{screen:"kitchen"}).profile).news,"legacy");
 assert.deepEqual(selectBoardProfile(boardReadModel(existing),{screen:"broken"}),
  {profile:"",boardId:"",source:"default"});
 assert.deepEqual(selectBoardProfile(boardReadModel(null)),{profile:"",boardId:"",source:"default"});
});

test("actual wall panel getter selects the board and refreshes its model after configuration changes",async()=>{
 const {readFileSync}=await import("node:fs");
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const getter=js.slice(js.indexOf("get automaticProfileName(){"),js.indexOf("setBaseConfig(base){"));
 const api=new Function("boardReadModel","selectBoardProfile","visiblePanelProfile","location","window","return (class{"+getter+"}).prototype;")(
  boardReadModel,selectBoardProfile,visiblePanelProfile,{search:"?auto_profile=1"},{innerWidth:390,innerHeight:844});
 const id="a".repeat(32);
 const wall=Object.assign(Object.create(api),{panelView:true,registeredDeviceId:"browser",
  baseConfig:{profiles:{Day:{},"Telefon stående":{}},_liveboard_ids:{Day:id},_liveboard_assignments:{browser:id}}});
 assert.equal(wall.profileName,"Day");
 const m=wall.boardModel;
 assert.equal(wall.profileName,"Day");
 assert.equal(wall.boardModel,m);
 wall.baseConfig={profiles:{"Telefon stående":{}},_liveboard_assignments:{browser:id}};
 assert.equal(wall.profileName,"Telefon stående");
 assert.notEqual(wall.boardModel,m);
 wall.previewMode=true;
 assert.equal(wall.profileName,"");
 wall.studioRequested=true;
 assert.equal(wall.profileName,"");
});

test("the actual panel retains its Remote Studio patch on title refresh but not on a board switch",async()=>{
 const {readFileSync}=await import("node:fs");
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const methods=js.slice(js.indexOf("get automaticProfileName(){"),js.indexOf("connectDisplay(){"));
 const api=new Function("boardReadModel","selectBoardProfile","visiblePanelProfile","resolveProfile","withLayoutDefaults","location","window",
  "return (class{"+methods+"}).prototype;")(boardReadModel,selectBoardProfile,visiblePanelProfile,resolveProfile,withLayoutDefaults,{search:""},{innerWidth:1280,innerHeight:800});
 const day="a".repeat(32),night="b".repeat(32);
 const config={profiles:{Day:{news:"day"},Night:{news:"night"}},_liveboard_ids:{Day:day,Night:night},
  _liveboard_assignments:{browser:day}};
 const wall=Object.assign(Object.create(api),{panelView:true,registeredDeviceId:"browser",activeProfile:"Day",
  remoteLayout:{news:"lokal rettelse"},displayConnection:{saved:{news:"lokal rettelse"}}});
 assert.equal(wall.setBaseConfig({...config,_liveboard_titles:{[day]:"Det nye navn"}}).news,"lokal rettelse");
 assert.equal(wall.displayConnection.saved.news,"lokal rettelse");
 assert.equal(wall.setBaseConfig({...config,_liveboard_assignments:{browser:night}}).news,"night");
 assert.deepEqual(wall.displayConnection.saved,{});
});

test("TimeSwitch week and live choice agree across Sunday midnight and overlapping rules",()=>{
 const config={profiles:{Base:{},Night:{},Morning:{}},screens:{wall:"Base",other:"Night"},
  schedules:[
   {screen:"other",profile:"Night",days:[1],start:"02:00",end:"06:00"},
   {screen:"wall",profile:"Night",days:[0],start:"23:00",end:"03:00"},
   {screen:"wall",profile:"Morning",days:[1],start:"02:30",end:"07:00"},
  ]};
 const model=boardReadModel(config);
 const week=screenWeek(model,"wall",new Date("2026-11-23T01:45:00Z"),"Europe/Copenhagen");
 assert.deepEqual(week.days[1].map(s=>[s.start,s.end,s.profile.name,s.rules]),[
  [0,150,"Night",[2]],[150,180,"Night",[2,3]],[180,420,"Morning",[3]],[420,1440,"Base",[]]
 ]);
 assert.equal(week.current,week.days[1][1]);
 for(let day=0;day<7;day++){
  for(const slot of week.days[day]){
   for(const minute of [slot.start,slot.end-1]){
    const now=new Date(Date.UTC(2026,10,22+day,0,minute));
    assert.equal(selectBoardProfile(model,{screen:"wall",now}).profile,slot.profile.name);
   }
  }
 }
 assert.equal(screenWeek(model,"other").days[0].length,1);
});

test("TimeSwitch follows Copenhagen wall time through the skipped and repeated Sunday hour",()=>{
 const model=boardReadModel({...base,schedules:[
  {screen:"kitchen",profile:"Night",days:[0],start:"02:15",end:"02:45"}
 ]});
 for(const [instant,profile,minute] of [
  ["2026-03-29T00:59Z","Day",119],["2026-03-29T01:00Z","Day",180],
  ["2026-10-25T00:15Z","Night",135],["2026-10-25T00:45Z","Day",165],
  ["2026-10-25T01:15Z","Night",135],["2026-10-25T01:45Z","Day",165]
 ]){
  const now=new Date(instant),zone="Europe/Copenhagen";
  const week=screenWeek(model,"kitchen",now,zone);
  assert.deepEqual(week.local,{day:0,minute});
  assert.equal(week.current.profile.name,profile);
  assert.equal(selectBoardProfile(model,{screen:"kitchen",now,zone}).profile,profile);
 }
});

test("TimeSwitch excludes unavailable profiles, keeps edited titles and handles an invalid time zone",()=>{
 const id="a".repeat(32);
 const cfg={...base,_liveboard_ids:{Day:id},_liveboard_titles:{[id]:"Køkken"},
  schedules:[...base.schedules,{...base.schedules[0],profile:"Removed"}]};
 const model=boardReadModel(cfg),now=new Date("2026-11-23T22:30Z");
 const week=screenWeek(model,"kitchen",now,"invalid");
 assert.equal(week.local,null);
 assert.equal(week.current.profile.title,"Køkken");
 assert.equal(JSON.stringify(week).includes("Removed"),false);
 assert.equal(screenWeek(model,"kitchen",now,"UTC").current.profile.name,"Night");
 assert.equal(screenWeek(model,"missing"),null);
 assert.equal(screenWeek(model,"kitchen",new Date(NaN)).current.profile.name,"Day");
});

test("TimeSwitch saves only the two shared schedule fields at the checked revision",async()=>{
 const {scheduleUpdate}=await import("../custom_components/tiny_liveboard/frontend/timeswitch.js");
 const server={...base,widgets:[{kind:"clock",x:60}],_liveboard_assignments:{abc:"board"}};
 const before=JSON.stringify(server);
 const screenText=JSON.stringify({kitchen:"Night"});
 const request=scheduleUpdate(server,screenText,"[]");
 assert.deepEqual(request,{type:"tiny_liveboard/save",expected_revision:4,
  config:{...server,screens:{kitchen:"Night"},schedules:[]}});
 assert.equal(JSON.stringify(server),before);
});

test("TimeSwitch rejects dangling or incomplete references before saving",async()=>{
 const {scheduleUpdate}=await import("../custom_components/tiny_liveboard/frontend/timeswitch.js");
 const rule=base.schedules[0];
 for(const invalid of [{screen:"deleted"},{profile:"unsaved"},{profile:"constructor"},
    {start:"24:00"},{end:"22:00"},{days:[]},{days:[-1]},{days:[7]}]){
  assert.throws(()=>scheduleUpdate(base,JSON.stringify(base.screens),JSON.stringify([{...rule,...invalid}])));
 }
 assert.throws(()=>scheduleUpdate(base,'{"wall":"Missing"}',"[]"));
 assert.throws(()=>scheduleUpdate(base,'null',"[]"));
 assert.throws(()=>scheduleUpdate(base,'{}',"{"));
});
