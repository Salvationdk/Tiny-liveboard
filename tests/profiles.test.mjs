import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
const helpers=source.slice(source.indexOf("export function resolveProfile"),source.indexOf("class TinyLiveboard extends"));
const {scheduledProfile,resolveProfile,defaultBoardBoxes,boardScale,withLayoutDefaults}=await import("data:text/javascript;base64,"+Buffer.from(helpers).toString("base64"));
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

const layoutSource=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/layout.js",import.meta.url),"utf8");
const {elementVisible,localSlot}=await import("data:text/javascript;base64,"+Buffer.from(layoutSource).toString("base64"));
const overnight={schedule:[{days:[6],from:"22:00",to:"04:00"}]};
const zone="Europe/Copenhagen";
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-28T23:45:00Z"))),true);
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-29T01:45:00Z"))),true);
assert.equal(elementVisible(overnight,localSlot(zone,new Date("2026-03-29T02:00:00Z"))),false);
assert.equal(elementVisible({...overnight,hidden:true},{day:6,minute:1350}),false);
