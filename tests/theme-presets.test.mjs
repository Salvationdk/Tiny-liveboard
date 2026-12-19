import test from "node:test";
import assert from "node:assert/strict";
import {themes,themeNames,designPresets,designPresetValues,applyTheme,themeControls} from "../custom_components/tiny_liveboard/frontend/themes.js";

const host=()=>{
 const vars=new Map();
 return {dataset:{},style:{setProperty:(name,value)=>vars.set(name,String(value)),getPropertyValue:name=>vars.get(name)||""}};
};
const luminance=color=>{
 const rgb=color.slice(1).match(/../g).map(hex=>parseInt(hex,16)/255);
 const channels=rgb.map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
};
const contrast=(a,b)=>{
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
};
test("the four Studio presets have readable text over their base and card surfaces",()=>{
 assert.deepEqual(Object.values(designPresets).map(p=>p.title),["Neon Blue","Purple Glass","Emerald Tech","Midnight"]);
 assert.equal(Object.keys(themes).length,themeNames.length);
 for(const [key,preset] of Object.entries(designPresets)){
  const [bg,surface,text,accent]=preset.palette;
  assert.ok(contrast(text,bg)>=4.5,key+" background");
  assert.ok(contrast(text,surface)>=4.5,key+" surface");
  assert.ok(contrast(accent,surface)>=4.5,key+" accent");
  const board=host(),draft=designPresetValues(key);
  applyTheme(board,draft);
  assert.equal(board.dataset.boardTheme,key);
  assert.equal(board.style.getPropertyValue("--tl-surface"),surface);
  assert.equal(board.style.getPropertyValue("--tl-radius"),preset.themeRadius+"px");
  assert.match(board.style.getPropertyValue("--tl-translucent-surface"),/rgba\(/);
 }
});
test("existing themes and custom palettes keep their values",()=>{
 assert.deepEqual(themes.midnight,["#10141d","#202936","#ffffff","#38bdf8"]);
 assert.deepEqual(themes.tinyNeon,["#050610","#121329","#e7faff","#00e5ff"]);
 assert.deepEqual(themes.purple,["#292336","#473b56","#f2eaf8","#c0a4de"]);
 const board=host();
 applyTheme(board,{boardTheme:"midnight",themeRadius:0,themeGlass:41,themeWeight:"700"});
 assert.equal(board.style.getPropertyValue("--tl-radius"),"0px");
 assert.equal(board.style.getPropertyValue("--tl-translucent-surface"),"rgba(32,41,54,0.41)");
 assert.equal(board.style.getPropertyValue("--tl-weight"),"700");
 applyTheme(board,{...designPresetValues("purpleGlass",true),themebg:"#001122"});
 assert.equal(board.dataset.boardTheme,"custom");
 assert.equal(board.style.getPropertyValue("--tl-bg"),"#001122");
 assert.equal(board.style.getPropertyValue("--tl-radius"),"20px");
 assert.equal(designPresetValues("constructor"),null);
 assert.equal(designPresetValues("tinyNeon"),null);
});
test("Studio's actual preset buttons update only the theme draft; palette customization preserves design options",()=>{
 const previous={document:globalThis.document,Option:globalThis.Option,location:globalThis.location};
 const make=(tag,text="")=>{
  const n={tag,textContent:text,children:[],attrs:{},listeners:{},className:"",value:"",...host(),
   append(...xs){for(const x of xs){x.parent=this;this.children.push(x)}},
   prepend(...xs){for(const x of xs)x.parent=this;this.children.unshift(...xs)},
   replaceChildren(...xs){this.children=[];this.append(...xs)},add(x){this.append(x)},after(){},
   setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){(this.listeners[k]??=[]).push(f)},
   dispatchEvent(ev){for(const f of this.listeners[ev.type]??[])f(ev);if(ev.bubbles)this.parent?.dispatchEvent(ev);return true;}
  };
  return n;
 };
 const find=(node,fn)=>fn(node)?node:node.children.map(x=>find(x,fn)).find(Boolean);
 globalThis.document={createElement:make,createTextNode:text=>make("#text",text)};
 globalThis.Option=function(text,value){return {...make("option",text),value}};
 globalThis.location={origin:"https://example.test"};
 try{
  const section=make("section"),inputs={},cfg={boardTheme:"midnight",themeRadius:30,themeBackground:"https://example.test/bg.jpg",widgets:[{id:"old"}]},library={folk:{boardTheme:"tinyNeon"}};
  themeControls(section,inputs,cfg,library);
  const event={count:0};
  section.addEventListener("change",()=>event.count++);
  find(section,n=>n.tag==="button"&&n.children.some(x=>x.textContent==="Purple Glass")).onclick();
  assert.equal(inputs.boardTheme.value,"purpleGlass");
  assert.equal(inputs.themeRadius.value,"20");
  assert.equal(inputs.themeBackground.value,"https://example.test/bg.jpg");
  assert.equal(event.count,1);
  assert.deepEqual(cfg.widgets,[{id:"old"}]);
  assert.equal(cfg.boardTheme,"midnight");
  assert.deepEqual(library,{folk:{boardTheme:"tinyNeon"}});
  inputs.themeRadius.value="24";
  find(section,n=>n.textContent==="Tilpas paletten").onclick();
  assert.equal(inputs.boardTheme.value,"custom");
  assert.equal(inputs.themeRadius.value,"24");
  assert.equal(inputs.themebg.value,designPresets.purpleGlass.palette[0]);
  assert.equal(event.count,2);
 }finally{
  for(const [key,value] of Object.entries(previous)){
   if(value===undefined)delete globalThis[key];else globalThis[key]=value;
  }
 }
});
