import test from "node:test";
import assert from "node:assert/strict";
import {rewindWindow,neighboringEvent} from "../custom_components/tiny_liveboard/frontend/surveillance-view.js";

const clip=(modified,duration)=>({file:"clip"+modified,modified,duration});
const data={now:100000,items:[clip(99900,100),clip(13000,800),clip(12000,100),clip(50000,0)],
  markers:[{time:99980},{time:13599},{time:13700,person:true},{time:14000},{time:100000}]};
test("24h includes partial clips, filters gaps and never mutates the source",()=>{
  const model=rewindWindow(data);
  assert.equal(model.start,13600);
  assert.equal(model.items.length,2);
  assert.equal(model.at(13600),data.items[1]);
  assert.equal(model.at(13800),undefined);
  assert.equal(model.at(13599),undefined);
  assert.equal(model.at(99999),data.items[0]);
  assert.equal(model.at(100000),undefined);
  assert.deepEqual(model.markers.map(m=>m.time),[13700,99980]);
  assert.equal(data.markers.length,5);
});
test("previous and next go to strictly different playable events",()=>{
  const {markers}=rewindWindow(data);
  assert.equal(neighboringEvent(markers,99980,-1).person,true);
  assert.equal(neighboringEvent(markers,13700,1).time,99980);
  assert.equal(neighboringEvent(markers,99980,1),undefined);
  assert.equal(neighboringEvent([],0,-1),undefined);
});
test("missing clips cannot supply a playable marker",()=>{
  assert.deepEqual(rewindWindow({now:30,items:[null,{},clip(20,NaN)],markers:[{time:25}]}).markers,[]);
  assert.equal(rewindWindow().at(0),undefined);
});
