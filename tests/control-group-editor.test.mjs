import test from "node:test";
import assert from "node:assert/strict";
import {controlGroupEditor} from "../custom_components/tiny_liveboard/frontend/control-group-editor.js";

const panel="a".repeat(32), absent="b".repeat(32), id="c".repeat(32);
const doc={createElement:()=>({
  children:[],style:{},value:"",attrs:{},setAttribute(k,v){this.attrs[k]=v;},
  append(...items){this.children.push(...items);},
  replaceChildren(...items){this.children=items;}
})};
const group={id,name:"Stuen",members:[panel]};
const rows=[{device:panel,name:"Panel",online:false}];
const snapshot=(groups=[],revision=3)=>({groups,revision});

function start(methods={}) {
  const calls=[];
  const data={control_groups:()=>snapshot(),control_snapshot:()=>rows,...methods};
  const {root,reset}=controlGroupEditor({doc,active:()=>true,callWS:msg=>{
    calls.push(msg);
    return data[msg.type.split("/").pop()](msg);
  }});
  const [toggle,body]=root.children, [groupLabel,nameLabel,members,save,remove,confirm,cancel,refresh,status]=body.children;
  return {calls,toggle,group:groupLabel.children[0],name:nameLabel.children[0],members,save,remove,confirm,cancel,refresh,status,reset,
    checkbox:index=>members.children[index+1].children[0]};
}

test("creates a named group only on explicit save, with current revision and no switch",async()=>{
  const ui=start({control_group_save:()=>snapshot([group],4)});
  assert.equal(ui.calls.length,0);
  await ui.toggle.onclick();
  ui.name.value=" Stuen ";
  ui.name.oninput();
  assert.equal(ui.save.disabled,true);
  ui.checkbox(0).checked=true;
  ui.checkbox(0).onchange();
  assert.equal(ui.save.disabled,false);
  await ui.save.onclick();
  assert.deepEqual(ui.calls.at(-1),{type:"tiny_liveboard/control_group_save",revision:3,name:"Stuen",members:[panel]});
  assert.equal(ui.group.value,id);
  assert.match(ui.status.textContent,/Gruppen er gemt/);
  assert.equal(ui.save.disabled,true);
});

test("unknown member can be explicitly removed; group removal requires confirmation",async()=>{
  const ui=start({control_groups:()=>snapshot([{...group,members:[panel,absent]}]),
    control_group_save:()=>snapshot([group],4), control_group_remove:()=>snapshot([],5)});
  await ui.toggle.onclick();
  ui.group.value=id;
  ui.group.onchange();
  assert.equal(ui.save.disabled,true);
  assert.equal(ui.checkbox(1).checked,true);
  ui.checkbox(1).checked=false;
  ui.checkbox(1).onchange();
  await ui.save.onclick();
  assert.equal(ui.calls.at(-1).group_id,id);
  ui.remove.onclick();
  ui.cancel.onclick();
  await ui.confirm.onclick();
  assert.equal(ui.calls.length,3);
  ui.remove.onclick();
  await ui.confirm.onclick();
  assert.deepEqual(ui.calls.at(-1),{type:"tiny_liveboard/control_group_remove",revision:4,group_id:id});
  assert.match(ui.status.textContent,/Ingen skærme er slettet/);
});

test("a stale write clears controls and reloads only when asked; never resends",async()=>{
  let revision=3;
  const ui=start({control_groups:()=>snapshot([],revision),control_group_save:()=>{throw Error("conflict");}});
  await ui.toggle.onclick();
  ui.name.value="Stuen";
  ui.checkbox(0).checked=true;
  ui.checkbox(0).onchange();
  await ui.save.onclick();
  assert.match(ui.status.textContent,/Genindlæs/);
  await ui.save.onclick();
  assert.equal(ui.calls.length,3);
  assert.ok(ui.save.disabled);
  revision=4;
  await ui.refresh.onclick();
  assert.equal(ui.calls.filter(m=>m.type.endsWith("_save")).length,1);
});

test("late result after reset never reaches a reopened editor",async()=>{
  let resolve;
  let loads=0;
  const ui=start({control_groups:()=>++loads===1?new Promise(r=>{resolve=r;}):snapshot([],5)});
  const first=ui.toggle.onclick();
  await Promise.resolve();
  ui.reset();
  await first;
  await ui.toggle.onclick();
  resolve(snapshot([group],3));
  await Promise.resolve();
  assert.deepEqual(ui.group.children.map(o=>o.value),[""]);
});
