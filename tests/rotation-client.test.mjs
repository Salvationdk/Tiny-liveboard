import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {boardReadModel,selectBoardProfile,resolveProfile,withLayoutDefaults} from "../custom_components/tiny_liveboard/frontend/board-layout.js";
import {createRotationClock,visiblePanelProfile} from "../custom_components/tiny_liveboard/frontend/rotation-client.js";

const ids={Day:"a".repeat(32),Night:"b".repeat(32)};
const plan={enabled:true,entries:[{boardId:ids.Day,seconds:5},{boardId:ids.Night,seconds:5}]};
const cfg={profiles:{Base:{news:"base"},Day:{news:"day"},Night:{news:"night"}},screens:{kitchen:"Base"},
 _liveboard_ids:ids,rotations:{tablet:plan}};
const fallback={profile:"Base",boardId:"",source:"screen"};

test("rotation keeps elapsed time across harmless configuration refresh but restarts after reconnect",()=>{
 const c=createRotationClock();
 const model=boardReadModel(cfg);
 const sample=(now,generation=0,m=model)=>c.sample({model:m,plan,fallback,now,generation});
 assert.equal(sample(1000).selection.profile,"Day");
 assert.equal(sample(6000,0,boardReadModel({...cfg,_revision:1})).selection.profile,"Night");
 assert.equal(sample(7000,1).selection.profile,"Day");
 c.reset();
 assert.equal(sample(15000,1).selection.profile,"Day");
});

test("rejected switches throttle matching targets, not a fresh TimeSwitch fallback",()=>{
 const c=createRotationClock(),model=boardReadModel(cfg);
 const sample=(now,fb=fallback)=>c.sample({model,plan,now,fallback:fb});
 assert.equal(sample(0).selection.profile,"Day");
 assert.equal(sample(5100).selection.profile,"Night");
 c.reject("Night",5100);
 assert.equal(sample(5500).retryAllowed,false);
 assert.equal(sample(7600).retryAllowed,true);
 c.reject("Night",7600);
 const forced=sample(8000,{...fallback,source:"schedule"});
 assert.equal(forced.retryAllowed,true);
 assert.equal(forced.selection.profile,"Base");
});

test("removed or hidden profiles are never kept after a fresh filtered config",()=>{
 const model=boardReadModel({...cfg,profiles:{Base:{},Day:{}}});
 assert.equal(visiblePanelProfile({model,automatic:"Base",active:"Night",rotating:true,eligible:true}),"Base");
 assert.equal(visiblePanelProfile({model,automatic:"Base",manual:"Night",active:"Day",rotating:true,eligible:true}),"Base");
 assert.equal(visiblePanelProfile({model,automatic:"Base",manual:"Day",active:"Night",rotating:true,eligible:true}),"Day");
});

test("real client glue holds the confirmed rotation during sync and resumes the latest fallback safely",async()=>{
 const src=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const methods=src.slice(src.indexOf("get automaticProfileName(){"),src.indexOf("connectDisplay(){"));
 let now=0;
 const doc={hidden:false},location={search:"?screen=kitchen"};
 const api=new Function("boardReadModel","selectBoardProfile","visiblePanelProfile","createRotationClock",
  "resolveProfile","withLayoutDefaults","location","window","document","performance","hasOwn",
  "return (class{"+methods+"}).prototype;")(
   boardReadModel,selectBoardProfile,visiblePanelProfile,createRotationClock,resolveProfile,withLayoutDefaults,
   location,{innerWidth:1280,innerHeight:800},doc,{now:()=>now},(o,k)=>Object.prototype.hasOwnProperty.call(o,k));
 const requested=[];
 const board=Object.assign(Object.create(api),{panelView:true,ready:true,registeredDeviceId:"tablet",
   activeProfile:"Base",baseConfig:cfg,shadowRoot:{querySelector:()=>null},
   closeDetailDialogs(){},updateToolbar(){},applyConfig(next){this.rendered=next;},
   displayConnection:{stop:()=>{},editing:false,generation:0,
    selectProfile:async (p,apply)=>{requested.push(p);apply({news:p+" local"});}}});
 await board.tickRotation();
 assert.deepEqual(requested,["Day"]);
 assert.equal(board.profileName,"Day");
 assert.equal(board.setBaseConfig({...cfg,_revision:1}).news,"Day local");
 board.displayConnection.pending=true;
 now=2300;await board.tickRotation();
 board.displayConnection.pending=false;
 now=5000;await board.tickRotation();
 assert.deepEqual(requested,["Day","Night"]);
 assert.equal(board.profileName,"Night");
 board.displayConnection.editing=true;
 location.search="?profile=Base";
 now=6000;await board.tickRotation();
 assert.deepEqual(requested,["Day","Night"]);
 board.displayConnection.editing=false;
 now=7000;await board.tickRotation();
 assert.deepEqual(requested,["Day","Night","Base"]);
 assert.equal(board.rotationActive,false);
 location.search="?screen=kitchen";
 now=8000;await board.tickRotation();
 now=13000;await board.tickRotation();
 assert.equal(board.profileName,"Night");
 const fresh=board.setBaseConfig({...cfg,profiles:{Base:{news:"base"},Day:{}}});
 assert.equal(board.activeProfile,"Base");
 assert.equal(fresh.news,"base");
 assert.equal(board.rotationActive,false);
});
