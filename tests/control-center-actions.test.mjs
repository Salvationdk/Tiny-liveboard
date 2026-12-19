import test from "node:test";
import assert from "node:assert/strict";
import {createControlActions,switchBlock,controlStatusText} from "../custom_components/tiny_liveboard/frontend/control-center-actions.js";
const row={device:"a",online:true,locked:false,profile:"A",allowedBoardIds:["b"]};
test("blocks unsafe targets",()=>{
  assert.equal(switchBlock({...row,online:false},"b"),"offline");
  assert.equal(switchBlock({...row,locked:true},"b"),"busy");
  assert.equal(switchBlock(row,"c"),"unauthorized");
});
test("request and separate acknowledgement",async()=>{
  const calls=[];
  const a=createControlActions(async msg=>{
    calls.push(msg);
    return msg.type.endsWith("control_switch")?{status:"requested",device:"a",request_id:"id"}:{status:"applied",device:"a",request_id:"id"};
  });
  assert.equal((await a.request(row,"b")).status,"requested");
  assert.equal(calls[0].expected_profile,"A");
  await assert.rejects(a.request(row,"b"),/busy/);
  assert.equal((await a.status()).status,"applied");
  assert.equal(calls[1].request_id,"id");
});
test("timeout requires fresh snapshot",async()=>{
  const a=createControlActions(async msg=>msg.type.endsWith("control_switch")?{status:"requested",device:"a",request_id:"id"}:msg.type.endsWith("control_snapshot")?[row]:{status:"timeout",device:"a",request_id:"id"});
  await a.request(row,"b");
  assert.equal((await a.status()).status,"timeout");
  assert.equal(controlStatusText("timeout"),"Skift ikke bekræftet");
  await assert.rejects(a.request(row,"b"),/refresh_required/);
  await a.snapshot();
  assert.equal((await a.request(row,"b")).status,"requested");
});
test("only the requested device and request ID can confirm a switch",async()=>{
  const applied={status:"applied",device:"a",request_id:"id"};
  const replies=[{...applied,status:"requested"}, {...applied,device:"other"},
    {...applied,request_id:"old"}, {status:"applied"}, applied];
  const actions=createControlActions(async()=>replies.shift());
  await actions.request(row,"b");
  for(let i=0;i<3;i++)await assert.rejects(actions.status(),/invalid_response/);
  assert.equal((await actions.status()).status,"applied");
});
test("incomplete server data cannot authorize a command",async()=>{
  assert.equal(switchBlock({...row,online:"false"},"b"),"offline");
  assert.equal(switchBlock({...row,locked:undefined},"b"),"busy");
  assert.equal(switchBlock({...row,profile:null},"b"),"conflict");
  const actions=createControlActions(async()=>({status:"requested",device:"a",request_id:42}));
  await assert.rejects(actions.request(row,"b"),/invalid_response/);
  await assert.rejects(actions.request(row,"b"),/refresh_required/);
});
