import test from "node:test";
import assert from "node:assert/strict";
globalThis.location={search:""};
const {DisplayConnection}=await import("../custom_components/tiny_liveboard/frontend/remote.js");

const boardId="a".repeat(32), requestId="b".repeat(32);

function fixture({reject=false}={}){
  const messages=[];
  const board={activeProfile:"Day",_hass:{async callWS(message){
    messages.push(message);
    if(message.type==="tiny_liveboard/client_switch"){
      assert.equal(board.activeProfile,"Day");
      if(reject)throw Error("Server refused");
      return {profile:"Night",editing:false,saved:{sample:true}};
    }
    assert.equal(board.activeProfile,"Night");
    return {status:"applied"};
  }}};
  const link=Object.assign(Object.create(DisplayConnection.prototype),{
    board,device:"panel",generation:1,connection:{connected:true},stop(){},editing:false,
    payload(){return {device:"panel",profile:board.activeProfile,metrics:{}};},
  });
  return {board,link,messages};
}

test("actual display connection acknowledges after the matching layout is applied",async()=>{
  const {board,link,messages}=fixture();
  await link.selectProfile("Night",(patch)=>{
    assert.deepEqual(patch,{sample:true});
    assert.equal(messages.length,1);
    board.activeProfile="Night";
  },boardId,requestId);
  assert.deepEqual(messages,[
    {type:"tiny_liveboard/client_switch",device:"panel",profile:"Night",expected_profile:"Day",
      metrics:{},board_id:boardId,request_id:requestId},
    {type:"tiny_liveboard/control_applied",device:"panel",request_id:requestId},
  ]);
});

test("no receipt after refusal or layout failure",async()=>{
  for(const reject of [true,false]){
    const {board,link,messages}=fixture({reject});
    await assert.rejects(link.selectProfile("Night",()=>{throw Error("Layout failed");},boardId,requestId));
    assert.equal(board.activeProfile,"Day");
    assert.equal(messages.length,1);
  }
});

test("no receipt from an invalidated connection or for a manual change",async()=>{
  for(const remote of [true,false]){
    const {board,link,messages}=fixture();
    await link.selectProfile("Night",()=>{
      board.activeProfile="Night";
      if(remote)++link.generation;
    },remote?boardId:undefined,remote?requestId:undefined);
    assert.equal(messages.length,1);
  }
});
