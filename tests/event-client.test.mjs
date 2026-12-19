import test from "node:test";
import assert from "node:assert/strict";
import {createPanelEventClient} from "../custom_components/tiny_liveboard/frontend/event-client.js";

const entityId="binary_sensor.door";
const rule={id:"door",enabled:true,entityId,fromState:"off",toState:"on",boardId:"c",priority:4,holdMs:2000};
const boards=new Map([["a",{name:"A",id:"a"}],["c",{name:"C",id:"c"}]]);
const model={boards};
const schedule={profile:"A",boardId:"a",source:"schedule"};
const rotation={...schedule,source:"rotation"};
const states=state=>state===null?{}:{[entityId]:{state}};
const sample=(client,state,now,updates={})=>client.ingest({
  states:states(state),rules:[rule],model,device:"one",generation:1,now,...updates,
});

test("event preempts rotation and schedule; expiry takes the current fallback",()=>{
  const client=createPanelEventClient();
  assert.equal(sample(client,"off",0.9),0);
  assert.equal(sample(client,"on",50.2),1);
  assert.equal(client.select(model,rotation,51).selection.source,"event");
  assert.equal(client.select(model,schedule,65).selection.profile,"C");
  assert.deepEqual(client.select(model,schedule,2050).selection,schedule);
});

test("Live Remote, manual or explicit pause discards transitions and re-baselines",()=>{
  const client=createPanelEventClient();
  sample(client,"off",0);
  sample(client,"on",10,{paused:true});
  assert.equal(sample(client,"on",11),0);
  assert.deepEqual(client.select(model,rotation,11).selection,rotation);
  sample(client,"off",12);
  assert.equal(sample(client,"on",13),1);
  sample(client,"on",14,{paused:true});
  assert.deepEqual(client.select(model,rotation,14).selection,rotation);
});

test("lost state access and reconnect clear events without replay",()=>{
  const client=createPanelEventClient();
  sample(client,"off",0);
  sample(client,"on",1);
  assert.equal(client.select(model,rotation,2).selection.profile,"C");
  sample(client,null,3);
  assert.deepEqual(client.select(model,rotation,4).selection,rotation);
  assert.equal(sample(client,"on",5),0);
  sample(client,"off",6);
  assert.equal(sample(client,"on",7,{generation:2}),0);
  assert.deepEqual(client.select(model,rotation,8).selection,rotation);
});

test("rule removal and board visibility remove pending activity",()=>{
  const client=createPanelEventClient();
  sample(client,"off",0);
  sample(client,"on",1);
  const reduced={boards:new Map([["a",boards.get("a")]])};
  sample(client,"on",2,{model:reduced});
  assert.deepEqual(client.select(reduced,schedule,3).selection,schedule);
  sample(client,"off",4);
  sample(client,"on",5);
  sample(client,"on",6,{rules:[]});
  assert.deepEqual(client.select(model,schedule,7).selection,schedule);
});

test("server rejection backs off the specific event board only",()=>{
  const client=createPanelEventClient();
  const long=[{...rule,holdMs:9000}];
  sample(client,"off",0,{rules:long});
  sample(client,"on",1,{rules:long});
  client.reject("C",2);
  assert.equal(client.select(model,rotation,2501).retryAllowed,false);
  assert.equal(client.select(model,rotation,2502).retryAllowed,true);
  assert.equal(client.select(model,{...schedule,source:"profile"},2503).retryAllowed,true);
});
