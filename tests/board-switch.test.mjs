import test from "node:test";
import {visiblePanelProfile} from "../custom_components/tiny_liveboard/frontend/rotation-client.js";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {boardReadModel,selectBoardProfile,resolveProfile,withLayoutDefaults} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {manualBoardChoices,neighboringBoard,swipeBoard} from "../custom_components/tiny_liveboard/frontend/board-switch.js";
globalThis.location={search:""};
const {DisplayConnection}=await import("../custom_components/tiny_liveboard/frontend/remote.js");

test("manual picker uses visible profiles and cycles in displayed order",()=>{
 const config={profiles:{Dag:{},Nat:{}},_liveboard_ids:{Dag:"a".repeat(32),Hidden:"b".repeat(32)},
  _liveboard_titles:{["a".repeat(32)]:"Zonen",["b".repeat(32)]:"Skjult"}};
 const rows=manualBoardChoices(boardReadModel(config));
 assert.deepEqual(rows.map(r=>r.title),["Nat","Zonen"]);
 assert.equal(neighboringBoard(rows,"Dag",1),"Nat");
 assert.equal(neighboringBoard(rows,"Nat",-1),"Dag");
 assert.equal(neighboringBoard(rows,"",-1),"Dag");
 assert.equal(neighboringBoard(rows,"Dag",0),null);
});
test("swipe requires a short mostly-horizontal gesture with the same pointer",()=>{
 const begin={id:1,x:100,y:100,time:100};
 assert.equal(swipeBoard(begin,{id:1,x:35,y:108,time:240}),1);
 assert.equal(swipeBoard(begin,{id:1,x:180,y:80,time:400}),-1);
 assert.equal(swipeBoard(begin,{id:1,x:150,y:149,time:240}),0);
 assert.equal(swipeBoard(begin,{id:1,x:30,y:100,time:1000}),0);
 assert.equal(swipeBoard(begin,{id:2,x:30,y:100,time:240}),0);
});
test("display switch rejects stale/offline sessions and applies only confirmed profile data",async()=>{
 const pipe=Object.create(DisplayConnection.prototype),requests=[],patches=[];
 pipe.board={_hass:{callWS:async req=>{
  requests.push(req);
  return {profile:req.profile,saved:{news:"night"},editing:false};
 }},updateToolbar(){}};
 pipe.payload=()=>({device:"screen",profile:"Day",metrics:{}});
 pipe.connection={connected:true};pipe.stop=()=>{};pipe.generation=2;pipe.editing=true;
 await assert.rejects(pipe.selectProfile("Night",x=>patches.push(x)),/live-redigeringen/);
 assert.equal(requests.length,0);
 pipe.editing=false;
 await pipe.selectProfile("Night",x=>patches.push(x));
 assert.deepEqual(patches,[{news:"night"}]);
 assert.equal(requests[0].expected_profile,"Day");
 pipe.board._hass.callWS=async()=>{pipe.generation++;return {profile:"Day",editing:true};};
 await assert.rejects(pipe.selectProfile("Day",x=>patches.push(x)),/afbrudt/);
 assert.equal(patches.length,1);
});
test("actual wall panel restores automatic TimeSwitch selection without persisting an override",async()=>{
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const methods=js.slice(js.indexOf("get automaticProfileName(){"),js.indexOf("connectDisplay(){"));
 const api=new Function("boardReadModel","selectBoardProfile","visiblePanelProfile","resolveProfile","withLayoutDefaults","location","window",
  "return (class{"+methods+"}).prototype;")(boardReadModel,selectBoardProfile,visiblePanelProfile,resolveProfile,withLayoutDefaults,
   {search:"?screen=kitchen"},{innerWidth:1280,innerHeight:800});
 const b=Object.assign(Object.create(api),{panelView:true,shadowRoot:{querySelector:()=>null},activeProfile:"Day",
  cfg:{kiosk:"no"},baseConfig:{profiles:{Day:{news:"day"},Night:{news:"night"}},screens:{kitchen:"Day"}},
  displayConnection:{editing:false,selectProfile:async (profile,onChosen)=>onChosen({news:profile+" local"})},
  closeDetailDialogs(){},updateToolbar(){},applyConfig(cfg){this.cfg=cfg}});
 assert.equal(b.profileName,"Day");
 await b.chooseBoard("Night");
 assert.equal(b.activeProfile,"Night");
 assert.equal(b.cfg.news,"Night local");
 assert.equal(b.profileName,"Night");
 assert.deepEqual(b.baseConfig.screens,{kitchen:"Day"});
 await b.chooseBoard(null);
 assert.equal(b.activeProfile,"Day");
 assert.equal(b.manualBoardProfile,null);
 await assert.rejects(b.chooseBoard("Hidden"),/ikke tilgængeligt/);
 b.displayConnection.editing=true;
 await assert.rejects(b.chooseBoard("Night"),/Live-redigering/);
 assert.equal(b.activeProfile,"Day");
});
