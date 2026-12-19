import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {studioWorkspace,studioCSS} from "../custom_components/tiny_liveboard/frontend/studio.js";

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
