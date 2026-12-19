import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {studioWorkspace,studioCSS,studioStep} from "../custom_components/tiny_liveboard/frontend/studio.js";
import {cloneConfig} from "../custom_components/tiny_liveboard/frontend/compat.js";

function fixture(){
 let requests=0;
 const root={activeElement:null};
 const element=()=>({dataset:{},attrs:{},scrollTop:0,child:{},
  setAttribute(k,v){this.attrs[k]=v},contains(node){return node===this.child}});
 const editor={...element(),clientWidth:320,getRootNode:()=>root};
 const body=element(),canvas=element(),panels=element(),views=element(),preview=element(),controls=element();
 const w=studioWorkspace(editor,body,canvas,panels,views,preview,controls,()=>requests++);
 return {w,editor,body,canvas,panels,views,preview,controls,root,requests:()=>requests};
}
test("a narrow Studio toggles two views without replacing the draft nodes",()=>{
 const f=fixture();
 f.w.section("Layout");
 f.w.resize();
 assert.equal(f.editor.dataset.compact,"true");
 assert.equal(f.body.dataset.view,"preview");
 assert.equal(f.preview.attrs["aria-pressed"],"true");
 const inspector=f.panels.child,canvas=f.canvas.child;
 f.controls.onclick();
 assert.equal(f.body.dataset.view,"controls");
 assert.equal(f.controls.attrs["aria-pressed"],"true");
 f.w.section("Datakilder");
 assert.equal(f.views.hidden,true);
 f.preview.onclick();
 f.w.section("Layout");
 assert.equal(f.views.hidden,false);
 assert.equal(f.body.dataset.view,"controls");
 f.preview.onclick();
 assert.equal(f.body.dataset.view,"preview");
 assert.equal(f.panels.child,inspector);
 assert.equal(f.canvas.child,canvas);
 assert.equal(f.requests(),3);
});
test("Studio responds to its available width and preserves a focused editor pane",()=>{
 const f=fixture();
 f.editor.clientWidth=1000;
 f.w.section("Layout");
 f.w.resize();
 f.body.scrollTop=f.canvas.scrollTop=f.panels.scrollTop=51;
 f.root.activeElement=f.panels.child;
 f.editor.clientWidth=660;
 f.w.resize();
 assert.equal(f.editor.dataset.compact,"true");
 assert.equal(f.body.dataset.view,"controls");
 assert.equal(f.panels.scrollTop,51);
 f.editor.clientWidth=661;
 f.w.resize();
 assert.equal(f.editor.dataset.compact,"false");
 f.w.resize();
 assert.equal(f.requests(),3);
 f.w.section("Diagnostik");
 assert.equal(f.body.dataset.layout,"false");
 assert.deepEqual([f.body.scrollTop,f.canvas.scrollTop,f.panels.scrollTop],[0,0,0]);
});
test("Studio integration binds compact view, resize and invalid draft handling",()=>{
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 assert.match(js,/studioWorkspace\(e,body,canvas,panels,narrowViews,showPreview,showControls,queuePreview\)/);
 assert.match(js,/previewObserver=new ResizeObserver\(\(\)=>\{workspace\.resize\(\);queuePreview\(\)\}\)/);
 assert.match(js,/openTab\("Layout"\);workspace\.show\("controls"\);inspector\.scrollIntoView/);
 assert.match(js,/remoteEdit\.save\(capture\(\)\)/);
 assert.match(studioCSS,/\[data-compact="true"\].+\[data-view="controls"\]>\.studio-canvas/);
 assert.match(studioCSS,/\[data-compact="true"\].+\[data-view="preview"\]>\.studio-panel-stack/);
});

test("touch and keyboard steps stay inside the target, independent of preview size",()=>{
 const item={settings:{},visible:true,box:{x:0.1,y:50,w:27,h:49.9}};
 for(let i=0;i<9;i++)Object.assign(item.box,studioStep(item,"ArrowRight",0.1));
 assert.equal(item.box.x,1);
 assert.deepEqual(studioStep(item,"ArrowDown",5),{y:50.1});
 assert.deepEqual(studioStep(item,"ArrowUp",1),{y:49});
 assert.deepEqual(studioStep(item,"ArrowLeft",5),{x:0});
 assert.equal(item.box.x,1);
 item.box.x=73;
 assert.equal(studioStep(item,"ArrowRight",0.1),null);
});

test("locked, hidden and missing layers ignore movement without creating a change",()=>{
 const item={settings:{locked:true},visible:true,box:{x:4,y:5,w:27,h:27}};
 assert.equal(studioStep(item,"ArrowRight",1),null);
 assert.equal(studioStep({...item,settings:{},visible:false},"ArrowRight",1),null);
 assert.equal(studioStep({...item,settings:{}},"Enter",1),null);
 assert.equal(studioStep(undefined,"ArrowUp",1),null);
});

test("Studio undo and redo keep unfinished layers and selection out of the published layout",async()=>{
 const js=readFileSync(new URL("../custom_components/tiny_liveboard/frontend/display.js",import.meta.url),"utf8");
 const block=(start,end)=>{
   const first=js.indexOf(start),last=js.indexOf(end,first);
   assert.ok(first>=0&&last>first);
   return js.slice(first,last);
 };
 // Exercise the same private capture and history closures as Studio.
 const original=globalThis.location;
 globalThis.location={search:""};
 let widgetConfigured;
 try{({widgetConfigured}=await import("../custom_components/tiny_liveboard/frontend/widgets.js"))}
 finally{if(original===undefined)delete globalThis.location;else globalThis.location=original}
 const run=new Function("cloneConfig","widgetConfigured",`
   const profiles={},screenAssignments={},schedules={},mainElements={},layerInputs={},inputs={};
   const custom={checked:true},sources=[],input={value:""},layout={contains:()=>false};
   const e={getRootNode:()=>({})},refreshProfiles=()=>{},drawSchedules=()=>{},queuePreview=()=>{};
   let draft={c0:{x:1}},selection="w1",widgets=[{kind:"clock",z:2},{kind:"lovelace",z:3}];
   const applyProfile=(v,record,boxes)=>{widgets=v.widgets;draft=boxes};
   ${block("const capture=(includeDrafts","const profileSave=")}
   ${block("const undoStack=[],redoStack=[]","const command=(title,action)")}
   snapshot();widgets[1].z=1;selection="w0";draft.c0.x=25;
   restore(undoStack,redoStack);
   const undo=editorState(),published=capture();
   restore(redoStack,undoStack);
   return {undo,published,redo:editorState()};
 `);
 const {undo,published,redo}=run(cloneConfig,widgetConfigured);
 assert.equal(undo.selection,"w1");
 assert.deepEqual(undo.config.widgets[1],{kind:"lovelace",z:3});
 assert.equal(undo.draft.c0.x,1);
 assert.deepEqual(published.widgets,[{kind:"clock",z:2}]);
 assert.equal(redo.selection,"w0");
 assert.equal(redo.config.widgets[1].z,1);
 assert.equal(redo.draft.c0.x,25);
});
