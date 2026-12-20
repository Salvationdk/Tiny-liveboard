import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {templatePicker} from "../custom_components/tiny_liveboard/frontend/template-picker.js";

function fakeDoc(){
 const createElement=tag=>({
  tag,children:[],style:{},dataset:{},attrs:{},textContent:"",
  append(...nodes){this.children.push(...nodes)},
  replaceChildren(...nodes){this.children=nodes},
  setAttribute(name,value){this.attrs[name]=value},
 });
 return {createElement,createElementNS:(_ns,tag)=>createElement(tag)};
}
function mounted(){
 let permitted=true; const calls=[];
 const draft={camera0:"camera.front",camera1:"camera.back",dockNews:"yes"};
 const gallery=templatePicker(fakeDoc(),{readDraft:()=>draft,readWeather:()=>"weather.home",
  canApply:()=>permitted,onApply:patch=>calls.push(patch)});
 const [,selectors,summary,diagram,apply,status]=gallery.root.children;
 return {...gallery,selectors,summary,diagram,apply,status,draft,calls,permit:value=>permitted=value};
}
test("Studio picker previews format and selected schematic without changing the draft",()=>{
 const f=mounted(),[name,orientation]=f.selectors.children;
 assert.equal(name.children.length,12);
 assert.ok(f.diagram.children.some(x=>x.textContent==="Kamera 2"));
 const first=f.diagram.children.find(x=>x.textContent==="Kamera 1").style.width;
 orientation.value="portrait";
 orientation.onchange();
 assert.notEqual(f.diagram.children.find(x=>x.textContent==="Kamera 1").style.width,first);
 assert.equal(f.diagram.dataset.orientation,"portrait");
 name.value="agenda-focus";
 name.onchange();
 assert.equal(f.diagram.children.some(x=>x.textContent==="Kamera 2"),false);
 assert.ok(f.diagram.children.some(x=>x.textContent==="Kalender"));
 assert.equal(f.calls.length,0);
 assert.equal(f.draft.camera1,"camera.back");
});
test("applying requires an explicit click, respects live edit and recalculates hidden cameras",()=>{
 const f=mounted();
 f.permit(false);
 f.refresh();
 assert.equal(f.apply.disabled,true);
 f.apply.onclick();
 assert.equal(f.calls.length,0);
 assert.match(f.status.textContent,/Afslut live/);
 f.permit(true);
 f.refresh();
 assert.equal(f.apply.disabled,false);
 assert.equal(f.status.textContent,"");
 f.draft.visibility={c0:false};
 f.apply.onclick();
 assert.equal(f.calls.length,1);
 assert.deepEqual(f.calls[0].visibility,{c0:false,c1:true});
 assert.match(f.status.textContent,/udkastet.*Gem.*Fortryd/);
});
test("actual Studio callback snapshots first and only changes the draft layout",()=>{
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const a=js.indexOf("const applyTemplateDraft=patch=>{");
 const b=js.indexOf("templateGallery=templatePicker(",a);
 assert.ok(a>=0&&b>a);
 const get=new Function("patch","remoteEdit",js.slice(a,b).replace("const applyTemplateDraft=patch=>{",
  `let draft={prior:true},selection="w9";let actions=[],widgets=[{kind:"text"}];
const layerInputs={c0:{visible:{checked:true}},c1:{visible:{checked:true}}};
const custom={checked:false},dockNews={value:"yes"};
const multiSelection=new Set(["w9"]);
const snapshot=()=>actions.push(["snapshot",selection,widgets[0].kind]);
const cloneConfig=data=>JSON.parse(JSON.stringify(data));
const drawWidgets=()=>actions.push(["draw",selection,widgets[0].kind]);
const queuePreview=()=>actions.push(["preview"]);
const applyTemplateDraft=patch=>{`) + "\napplyTemplateDraft(patch);return {draft,selection,actions,custom,dockNews,widgets,layerInputs};");
 const patch={layout:{c0:{x:1}},dockNews:"no",widgets:[{kind:"calendar"}],visibility:{c0:false,c1:true}};
 assert.deepEqual(get(patch,{token:"live"}).actions,[]);
 const done=get(patch,null);
 assert.deepEqual(done.actions,[["snapshot","w9","text"],["draw","w0","calendar"],["preview"]]);
 assert.equal(done.layerInputs.c0.visible.checked,false);
 assert.equal(done.custom.checked,true);
 assert.equal(done.dockNews.value,"no");
 assert.deepEqual(done.draft,patch.layout);
 assert.notEqual(done.draft,patch.layout);
 assert.match(js,/if\(scheduleSettings.open\)timeSwitch.tick/);
 assert.doesNotMatch(js.slice(a,b),/callWS|saveLayout|remoteEdit\.save/);
});

test("photo frame previews a single editable local widget without copying camera or feed data",()=>{
 const f=mounted(),[name]=f.selectors.children;
 name.value="photo-frame";name.onchange();
 assert.deepEqual(f.diagram.children.map(item=>item.textContent),["Billedramme"]);
 f.apply.onclick();
 const patch=f.calls[0];
 assert.deepEqual(patch.visibility,{c0:false,c1:false});
 assert.equal(patch.widgets[0].fullscreen,true);
 assert.equal(patch.widgets[0].frameImages,"");
 assert.equal(patch.widgets[0].h,100);
 assert.equal(patch.widgets.length,1);
});

test("Dansk morgenoverblik loads Neon Blue and cards in one draft without revealing hidden cameras",()=>{
 const f=mounted(),[name]=f.selectors.children;
 name.value="morning-dk";
 name.onchange();
 assert.equal(f.calls.length,0);
 assert.ok(f.diagram.children.some(x=>x.textContent==="Energi"));
 f.draft.visibility={c0:false};
 f.apply.onclick();
 const [patch]=f.calls;
 assert.deepEqual(patch.visibility,{c0:false,c1:true});
 assert.equal(patch.theme.boardTheme,"neonBlue");
 assert.deepEqual(patch.widgets.map(w=>w.kind),["wall-status","wall-weather","wall-radar","calendar","wall-prices","wall-offers","clock","news","wall-morning-controls","news"]);
 assert.equal(patch.widgets.filter(w=>w.morningNews===true).length,1);
 assert.equal(f.draft.theme,undefined);
});

test("Studio shows different camera compositions before applying either reference layout",()=>{
 const f=mounted(),[name]=f.selectors.children;
 name.value="morning-dk";name.onchange();
 assert.ok(f.diagram.children.some(x=>x.textContent==="Hovedkamera"));
 assert.equal(f.diagram.children.find(x=>x.textContent==="Billed-i-billed").style.zIndex,"1");
 name.value="morning-mist";name.onchange();
 const [first,second]=f.diagram.children;
 assert.equal(first.textContent,"Kamera 1");
 assert.equal(second.textContent,"Kamera 2");
 assert.equal(first.style.width,second.style.width);
 assert.equal(f.calls.length,0);
 f.apply.onclick();
 assert.equal(f.calls.length,1);
});

test("library previews all layouts and leaves actual changes to the draft button",()=>{
 const f=mounted(),[,,,,,,browse,gallery]=f.root.children;
 browse.onclick();
 const grid=gallery.children.find(child=>child.className==="tl-library-grid");
 assert.equal(grid.children.length,12);
 const picture=grid.children.find(t=>t.children[0].textContent==="Energi og priser").children[1];
 assert.equal(picture.children.find(el=>el.dataset.kind==="wall-prices").children[0].tag,"svg");
 grid.children.find(t=>t.children[0].textContent==="Energi og priser").onclick();
 assert.ok(gallery.hidden);
 assert.equal(f.calls.length,0);
 f.apply.onclick();
 assert.ok(f.calls[0].widgets.some(w=>w.kind==="wall-prices"));
});
