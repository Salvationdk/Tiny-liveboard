import test from "node:test";
import assert from "node:assert/strict";
import {groupAcknowledgements,groupDispatchStudio,previewGroupRows} from "../custom_components/tiny_liveboard/frontend/control-group-switch.js";

const ids=["a","b","c","d","e"].map(x=>x.repeat(32));
const [a,b,c,groupId,boardId]=ids;
const online=(device,profile="A")=>({device,online:true,locked:false,allowedBoardIds:[boardId],profile});
const command={group_id:groupId,revision:0,board_id:boardId,expected_profiles:{[a]:"",[b]:"A"}};
const rows=[{device:a,status:"requested",request_id:"one"},
  {device:b,status:"requested",request_id:"two"},{device:c,status:"blocked",reason:"not_previewed"}];
const output={group_id:groupId,revision:0,board_id:boardId,results:rows};
test("group acknowledgements require exact scope, targets and unique per-screen request IDs",()=>{
  assert.equal(groupAcknowledgements(output,command,[a,b,c]),rows);
  for(const changed of [{group_id:a},{revision:1},{board_id:a},{results:rows.slice(0,2)},
    {results:[rows[0],{...rows[1],request_id:"one"},rows[2]]},
    {results:[rows[0],{...rows[1],device:"unknown"},rows[2]]},
    {results:[rows[0],{device:b,status:"blocked",reason:"applied"},rows[2]]},
    {results:[rows[0],rows[1],{device:c,status:"requested",request_id:"extra"}]},
    {results:[rows[0],rows[1],{device:c,status:"blocked",reason:"offline"}]},
    {results:[rows[0],{device:b,status:"blocked",reason:"not_previewed"},rows[2]]}]){
    assert.throws(()=>groupAcknowledgements({...output,...changed},command,[a,b,c]),/invalid_response/);
  }
  assert.doesNotThrow(()=>groupAcknowledgements({...output,results:[rows[0],
    {device:b,status:"blocked",reason:"offline"},rows[2]]},command,[a,b,c]));
});

test("preview accepts legacy empty profile; recheck does not add devices that were not shown ready",()=>{
  const preview=previewGroupRows([a,b,c,groupId],boardId,[
    online(a,""),online(b),{...online(c),online:false},online(groupId)
  ],groupId);
  assert.deepEqual(preview.map(r=>r.state),["ready","ready","offline","local"]);
  assert.equal(preview[0].profile,"");
  const checked=previewGroupRows([a,b,c,groupId],boardId,[online(a,""),online(b,"new"),online(c),online(groupId)],groupId,preview);
  assert.deepEqual(checked.map(r=>r.state),["ready","conflict","offline","local"]);
});

const doc={createElement:()=>({
  children:[],style:{},value:"",setAttribute(){},append(...items){this.children.push(...items);},
  replaceChildren(...items){this.children=items;}
})};
async function setup(handler){
  let revision=0;
  let time=0;
  const calls=[];
  const base={
    control_groups:()=>({revision,groups:[{id:groupId,name:"Min gruppe",members:[a,b,c]}]}),
    control_snapshot:()=>[online(a,""),online(b),{...online(c),online:false}],
    control_group_switch:()=>output,
    control_status:msg=>({device:msg.request_id==="one"?a:b,request_id:msg.request_id,status:"applied"})
  };
  Object.assign(base,handler);
  const ui=groupDispatchStudio({doc,active:()=>true,boards:()=>[{id:boardId,title:"Aften"}],now:()=>time,
    callWS:msg=>{calls.push(msg);return base[msg.type.split("/").pop()](msg);}});
  const [toggle,body]=ui.root.children;
  const [groupLabel,boardLabel,review,send,,status,list]=body.children;
  const [group]=groupLabel.children, [board]=boardLabel.children;
  await toggle.onclick();group.value=groupId;board.value=boardId;board.onchange();
  return {ui,toggle,review,send,status,list,calls,setRevision:x=>revision=x,setTime:x=>time=x};
}

test("changing revision after explicit preview prevents dispatch",async()=>{
  const x=await setup();
  assert.ok(x.send.disabled);
  await x.review.onclick();
  assert.ok(!x.send.disabled);
  x.setRevision(1);
  await x.send.onclick();
  assert.match(x.status.textContent,/Intet sendt/);
  assert.ok(!x.calls.some(m=>m.type.endsWith("_switch")));
});

test("a double click sends once; a mismatched receipt cannot confirm another screen",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const x=await setup({control_status:msg=>({device:msg.request_id==="one"?a:b,
    request_id:"two",status:"applied"})});
  await x.review.onclick();
  const work=x.send.onclick();
  await x.send.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(x.calls.filter(m=>m.type.endsWith("_switch")).length,1);
  assert.deepEqual(x.calls.find(m=>m.type.endsWith("_switch")).expected_profiles,command.expected_profiles);
  assert.match(x.list.children[0].textContent,/afventer/);
  x.setTime(650);t.mock.timers.tick(650);
  await work;
  assert.match(x.list.children[0].textContent,/ikke bekræftet/);
  assert.match(x.list.children[1].textContent,/Skift bekræftet/);
  assert.match(x.list.children[2].textContent,/Offline/);
  assert.ok(x.send.disabled);
});

test("a late receipt after closing is ignored and not polled",async()=>{
  let resolve;
  const x=await setup({control_group_switch:()=>new Promise(r=>{resolve=r;})});
  await x.review.onclick();
  const work=x.send.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  x.ui.reset();
  await work;
  await x.toggle.onclick();
  resolve(output);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(!x.calls.some(m=>m.type.endsWith("_status")));
  assert.doesNotMatch(x.status.textContent,/afventer|bekræftet/);
});
