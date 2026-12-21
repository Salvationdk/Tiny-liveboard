export const themes={
 midnight:["#10141d","#202936","#ffffff","#38bdf8"],nordic:["#edf0f2","#ffffff","#263340","#527d91"],amoled:["#000000","#121212","#ffffff","#a3e635"],glass:["#263b50","#415a70","#ffffff","#a5e4ff"],warm:["#302822","#493b30","#f5e7d4","#e7b47b"],cyber:["#100d20","#211934","#eee6ff","#c084fc"],
 frost:["#e9edf3","#ffffff","#20232a","#007aff"],appleMidnight:["#101923","#263646","#f1f5f9","#64aaff"],titanium:["#a6a198","#d8d3ca","#35332f","#807569"],space:["#151517","#2b2b2e","#f5f5f7","#a4a4ad"],sierra:["#aec4d8","#dce7f0","#263d53","#477ba7"],alpine:["#263c35","#435e50","#eaf2e8","#a8c5a3"],purple:["#292336","#473b56","#f2eaf8","#c0a4de"],desert:["#c7ae99","#f0dfce","#503e32","#ac8263"],liquidLight:["#cad9ed","#ffffff","#23334d","#007aff"],liquidDark:["#17283e","#263b55","#f0f5ff","#81c5ff"],tinyNeon:["#050610","#121329","#e7faff","#00e5ff"]};
const hasOwn=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
export const designPresets=Object.freeze({
  neonBlue:Object.freeze({title:"Neon Blue",palette:Object.freeze(["#061426","#10263e","#eef9ff","#58d5ff"]),
    themeRadius:10,themeGlass:86,themeBlur:9,themeFont:"system",themeWeight:"500"}),
  purpleGlass:Object.freeze({title:"Purple Glass",palette:Object.freeze(["#151024","#302348","#faf3ff","#d5aaff"]),
    themeRadius:20,themeGlass:88,themeBlur:14,themeFont:"rounded",themeWeight:"400"}),
  emeraldTech:Object.freeze({title:"Emerald Tech",palette:Object.freeze(["#091c19","#17332e","#edfff9","#65e6bc"]),
    themeRadius:8,themeGlass:94,themeBlur:4,themeFont:"system",themeWeight:"500"}),
  midnight:Object.freeze({title:"Midnight",palette:Object.freeze([...themes.midnight]),
    themeRadius:12,themeGlass:72,themeBlur:18,themeFont:"system",themeWeight:"400"}),
});
for(const [key,preset] of Object.entries(designPresets)){
  if(!hasOwn(themes,key))themes[key]=preset.palette;
}
export function designPresetValues(key,editablePalette=false){
  if(!hasOwn(designPresets,key))return null;
  const {palette,title,...style}=designPresets[key];
  const [themebg,themesurface,themetext,themeaccent]=palette;
  return {boardTheme:editablePalette?"custom":key,themebg,themesurface,themetext,themeaccent,...style};
}
export const themeNames=["Midnight","Nordic Light","AMOLED Black","Glass","Warm Home","Cyber","Apple Frost","Apple Midnight","Natural Titanium","Space Black","Sierra Blue","Alpine Green","Deep Purple","Desert Titanium","Liquid Glass Light","Liquid Glass Dark","Tiny Neon","Neon Blue","Purple Glass","Emerald Tech"];
export function applyTheme(host,cfg){let key=cfg.boardTheme||"midnight";if(key==="schedule"){const now=new Date(),minutes=now.getHours()*60+now.getMinutes(),parse=(v,d)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v||"")?Number(v.slice(0,2))*60+Number(v.slice(3)):d;const start=parse(cfg.themeDayStart,420),end=parse(cfg.themeNightStart,1320);key=(start<=end?minutes>=start&&minutes<end:minutes>=start||minutes<end)?cfg.themeDay||"frost":cfg.themeNight||"midnight"}if(key==="sun"){const state=host._hass?.states?.["sun.sun"]?.state;key=state==="above_horizon"?"frost":state==="below_horizon"?"midnight":"auto"}if(key==="auto")key=matchMedia("(prefers-color-scheme: dark)").matches?"appleMidnight":"frost";const colors=hasOwn(themes,key)?themes[key]:themes.midnight,preset=hasOwn(designPresets,key)?designPresets[key]:{};["bg","surface","text","accent"].forEach((k,i)=>{const v=cfg["theme"+k];host.style.setProperty("--tl-"+k,key==="custom"&&/^#[0-9a-f]{6}$/i.test(v||"")?v:colors[i])});host.style.setProperty("--tl-radius",Math.max(0,Math.min(40,Number(cfg.themeRadius??preset.themeRadius??12)||0))+"px");host.dataset.boardTheme=key;host.style.setProperty("--tl-font",({system:"system-ui",rounded:"ui-rounded, system-ui",serif:"Georgia, serif",mono:"monospace"}[cfg.themeFont??preset.themeFont]||"system-ui"));host.style.setProperty("--tl-weight",["300","400","500","600","700"].includes(String(cfg.themeWeight??preset.themeWeight))?String(cfg.themeWeight??preset.themeWeight):"400");for(const k of ["board","ticker","reader","capture"]){host.style.setProperty("--tl-scale-"+k,String(Math.max(.75,Math.min(2,Number(themeValue(cfg,scaleKey(k))??100)/100||1))))}const clamp=(v,d,max)=>Math.max(0,Math.min(max,Number(v??d)||0));const rgb=host.style.getPropertyValue("--tl-surface").trim().slice(1);
const channels=[0,2,4].map(i=>parseInt(rgb.slice(i,i+2),16));
host.style.setProperty("--tl-translucent-surface","rgba("+channels.join(",")+","+clamp(cfg.themeGlass,preset.themeGlass??72,100)/100+")");host.style.setProperty("--tl-blur",clamp(cfg.themeBlur,preset.themeBlur??18,40)+"px");let url="";try{const u=new URL(cfg.themeBackground||"",location.origin);if(cfg.themeBackground&&["http:","https:"].includes(u.protocol))url="url("+JSON.stringify(u.href)+")"}catch{}host.style.setProperty("--tl-image",url||"none");}
export const themeCSS=`:host{background:var(--tl-bg);background-image:var(--tl-image);background-size:cover;background-position:center;color:var(--tl-text)}.editor,.date,.ha-widget{background:var(--tl-surface);color:var(--tl-text)}.editor input,.editor select,.editor textarea,.tools button,.editor button{background:var(--tl-bg);color:var(--tl-text);border-color:var(--tl-accent)}.camera,.ha-widget{border-radius:var(--tl-radius)}.ticker{background:var(--tl-surface);color:var(--tl-text)}.date{color:var(--tl-text)}.tools button{border-color:var(--tl-accent)}:host([data-board-theme="tinyNeon"]) .camera,:host([data-board-theme="tinyNeon"]) .ha-widget{box-shadow:0 0 14px #00e5ff55,inset 0 0 0 1px #a855f7}:host{font-family:var(--tl-font);font-weight:var(--tl-weight);font-size:calc(16px * var(--tl-scale-board,1))}.ticker{font-size:calc(16px * var(--tl-scale-ticker,1))!important}.news-reader{font-size:calc(clamp(18px,2.8vh,30px) * var(--tl-scale-reader,1))!important}.capture-tools button{min-width:calc(44px * var(--tl-scale-capture,1))!important;min-height:calc(44px * var(--tl-scale-capture,1))!important}.capture-tools button svg{width:calc(22px * var(--tl-scale-capture,1));height:calc(22px * var(--tl-scale-capture,1))}.camera-diag,.camera-metrics{display:none!important}
.wall-theme-actions{display:flex;flex-wrap:wrap;gap:6px;margin-block:8px;align-items:center}
.wall-theme-actions small{color:var(--tl-text);overflow-wrap:anywhere}
:host([data-board-theme="neonBlue"]) .ha-widget,:host([data-board-theme="neonBlue"]) .camera{
  box-shadow:inset 0 0 0 1px #58d5ff8c,0 0 12px #58d5ff38;
}
:host([data-board-theme="purpleGlass"]) .ha-widget,:host([data-board-theme="purpleGlass"]) .ticker{
  background-color:var(--tl-surface);
  background-color:var(--tl-translucent-surface,var(--tl-surface));
  box-shadow:inset 0 0 0 1px #d5aaff59,0 4px 14px #0005;
}
:host([data-board-theme="emeraldTech"]) .ha-widget,:host([data-board-theme="emeraldTech"]) .camera{
  box-shadow:inset 0 0 0 1px #65e6bc70,0 4px 10px #0006;
}
.wall-theme-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px}
.editor .wall-theme-option{background:var(--sample-bg);color:var(--sample-text);border-color:var(--sample-surface);text-align:left;margin:0}
.editor .wall-theme-option[aria-pressed="true"]{border-color:var(--sample-accent);outline:2px solid var(--sample-accent)}
.wall-theme-sample{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding-top:6px}
.wall-theme-sample i{background:var(--sample-surface);min-height:12px;border-radius:4px;border-top:2px solid var(--sample-accent)}
.wall-theme-sample i:nth-child(-n+2){grid-column:span 2;min-height:26px}
.wall-icon-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;padding:8px}
`;
const scaleKey = name => "scale"+name[0].toUpperCase()+name.slice(1);
const themeValue = (config,key) => config[key]??(key.startsWith("scale")?config[key.toLowerCase()]:undefined);

export function themeControls(e,inputs,cfg,libraryData){
const field=document.createElement("fieldset");
field.innerHTML="<legend>Vælg tema</legend>";
const advanced=document.createElement("details"), advancedTitle=document.createElement("summary");
advancedTitle.textContent="Avanceret · farver, skrift og temafiler";
advanced.append(advancedTitle);
let target=field;
const add=(key,label,options,def,type)=>{const l=document.createElement("label"),v=document.createElement(options?"select":"input");l.textContent=label+" ";if(options)for(const [id,name] of options)v.add(new Option(name,id));else v.type=type;v.value=themeValue(cfg,key)??def;inputs[key]=v;l.append(v);target.append(l);return v};add("boardTheme","Tema",[...Object.keys(themes).map((k,i)=>[k,themeNames[i]]),["auto","Følg systemets tema"],["sun","Automatisk efter solen"],["schedule","Dag/nat efter tidsplan"],["custom","Custom Theme"]],"midnight");target=advanced;add("themeDay","Dagtema",Object.keys(themes).map((k,i)=>[k,themeNames[i]]),"frost");add("themeNight","Nattema",Object.keys(themes).map((k,i)=>[k,themeNames[i]]),"midnight");add("themeDayStart","Dag starter",null,"07:00","time");add("themeNightStart","Nat starter",null,"22:00","time");["bg","surface","text","accent"].forEach((k,i)=>add("theme"+k,["Baggrund","Flader","Tekst","Accent"][i],null,themes.midnight[i],"color"));const radius=add("themeRadius","Afrunding",null,"12","number");radius.min=0;radius.max=40;const range=(key,label,min,max,step,def)=>{const v=add(key,label,null,String(def),"range");v.min=min;v.max=max;v.step=step;v.value=themeValue(cfg,key)??def;const out=document.createElement("output");v.after(out);const show=()=>out.textContent=v.value;v.addEventListener("input",show);show();return v};for(const [k,label] of [["board","Generel tekst"],["ticker","Nyhedsbjælke"],["reader","Nyhedsvindue"],["capture","Kameraknapper"]])range(scaleKey(k),label+" %",75,200,5,100);add("themeFont","Skrifttype",[["system","System"],["rounded","Afrundet"],["serif","Serif"],["mono","Monospace"]],"system");add("themeWeight","Skriftvægt",["300","400","500","600","700"].map(x=>[x,x]),"400");const bg=add("themeBackground","Baggrundsbillede (URL eller /local/…)",null,"","text");const opacity=add("themeGlass","Glas: opacitet %",null,"72","number");opacity.min=0;opacity.max=100;const blur=add("themeBlur","Glas: sløring px",null,"18","number");blur.min=0;blur.max=40;const preview=document.createElement("div");
preview.textContent="Forhåndsvisning af tema";
preview.style.cssText="padding:12px;border-radius:8px";
field.append(preview);
const paint=()=>{
  const draft={...cfg};for(const k of Object.keys(inputs))draft[k]=inputs[k].value;
  applyTheme(preview,draft);
  preview.style.background="var(--tl-bg) var(--tl-image) center/cover";
  preview.style.color="var(--tl-text)";
};
field.addEventListener("input",paint);field.addEventListener("change",paint);
const cards=document.createElement("div");cards.className="wall-theme-gallery";
const featured=[
  ...Object.entries(designPresets).map(([key,preset])=>[key,preset.title]),
  ["frost","Lys dagslys"],["amoled","OLED kulsort"],["alpine","Nordisk skov"],["sun","Auto · sol op/ned"],
];
const initialPreset=cfg.boardTheme&&hasOwn(designPresets,cfg.boardTheme)?designPresets[cfg.boardTheme]:{};
for(const key of ["themeRadius","themeGlass","themeBlur","themeFont","themeWeight"]){
  if(cfg[key]==null&&initialPreset[key]!=null)inputs[key].value=String(initialPreset[key]);
}
let lastPreset=hasOwn(designPresets,inputs.boardTheme.value)?inputs.boardTheme.value:null;
const setPreset=(key,editablePalette=false)=>{
  const patch=designPresetValues(key,editablePalette);
  if(!patch)return;
  for(const [name,value] of Object.entries(patch)){
    if(inputs[name])inputs[name].value=String(value);
  }
  inputs.boardTheme.dispatchEvent(new Event("change",{bubbles:true}));
};
const paletteActions=document.createElement("div"),customize=document.createElement("button"),presetHint=document.createElement("small");
paletteActions.className="wall-theme-actions";
customize.type="button";customize.textContent="Tilpas paletten";
presetHint.textContent="Temaet ændrer kun udseendet. Layout og skærmvalg bevares.";
const syncCustomize=()=>{
  const selected=inputs.boardTheme.value;
  lastPreset=hasOwn(designPresets,selected)?selected:null;
  customize.disabled=!lastPreset;
};
customize.onclick=()=>{
  if(!lastPreset)return;
  advanced.open=true;
  const patch=designPresetValues(lastPreset,true);
  for(const name of ["boardTheme","themebg","themesurface","themetext","themeaccent"])inputs[name].value=patch[name];
  inputs.boardTheme.dispatchEvent(new Event("change",{bubbles:true}));
};
syncCustomize();
inputs.boardTheme.addEventListener("change",syncCustomize);
inputs.boardTheme.addEventListener("input",syncCustomize);
paletteActions.append(customize,presetHint);
for(const [key,title] of featured){
  const colors=themes[key]||themes.midnight, tile=document.createElement("button"), sample=document.createElement("span");
  tile.type="button";tile.className="wall-theme-option";
  for(const [index,name] of ["bg","surface","text","accent"].entries())tile.style.setProperty("--sample-"+name,colors[index]);
  tile.append(document.createTextNode(title));
  sample.className="wall-theme-sample";sample.setAttribute("aria-hidden","true");
  for(let i=0;i<6;i++)sample.append(document.createElement("i"));
  tile.append(sample);
  tile.onclick=()=>{
    if(hasOwn(designPresets,key))setPreset(key);
    else{inputs.boardTheme.value=key;inputs.boardTheme.dispatchEvent(new Event("change",{bubbles:true}))}
  };
  const pressed=()=>tile.setAttribute("aria-pressed",String(inputs.boardTheme.value===key));
  inputs.boardTheme.addEventListener("change",pressed);
  inputs.boardTheme.addEventListener("input",pressed);
  pressed();cards.append(tile);
}
const examples=document.createElement("details"), summary=document.createElement("summary"), gallery=document.createElement("div");
summary.textContent="Ikoner i vægpanelet";gallery.className="wall-icon-gallery";
for(const [glyph,name] of [["☀","Sol"],["🌤","Delvist skyet"],["☁","Overskyet"],["🌧","Regn"],["⚡","Torden"],["❄","Sne"],["≋","Tåge og vind"]]){
  const item=document.createElement("span");item.textContent=glyph+" "+name;gallery.append(item);
}
examples.append(summary,gallery);field.prepend(cards,paletteActions);advanced.append(examples);const keys=Object.keys(inputs);const defaults=Object.fromEntries(keys.map(k=>[k,inputs[k].value]));const reset=document.createElement("button");reset.type="button";reset.textContent="Nulstil design";reset.onclick=()=>{for(const k of keys){const el=inputs[k];el.value=({boardTheme:"midnight",themebg:"#10141d",themesurface:"#202936",themetext:"#ffffff",themeaccent:"#38bdf8",themeRadius:12,themeGlass:72,themeBlur:18,themeBackground:"",themeFont:"system",themeWeight:"400"}[k]??(k.startsWith("scale")?100:defaults[k]));el.dispatchEvent(new Event("input",{bubbles:true}))}};const exp=document.createElement("button");exp.type="button";exp.textContent="Eksportér tema";exp.onclick=()=>{const data=Object.fromEntries(keys.map(k=>[k,inputs[k].value]));const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="tiny-liveboard-theme.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};const imp=document.createElement("input");imp.type="file";imp.accept=".json,application/json";imp.onchange=async()=>{try{const file=imp.files[0];if(!file||file.size>65536)return;const data=JSON.parse(await file.text());for(const k of keys){const value=themeValue(data,k);if(typeof value!=="string"&&typeof value!=="number")continue;inputs[k].value=value;inputs[k].dispatchEvent(new Event("input",{bubbles:true}))}}catch{imp.setCustomValidity("Ugyldig temafil");imp.reportValidity()}};advanced.append(reset,exp,imp);const library=document.createElement("fieldset");library.innerHTML="<legend>Centralt temabibliotek</legend>";const name=document.createElement("input");name.placeholder="Temanavn";const select=document.createElement("select");const read=()=>libraryData;const write=()=>field.dispatchEvent(new Event("change",{bubbles:true}));const refresh=()=>{select.replaceChildren(new Option("Vælg gemt tema",""));for(const k of Object.keys(read()).sort())select.add(new Option(k,k))};const action=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};const save=action("Gem tema",()=>{const k=name.value.trim();if(!k||k.length>64||["__proto__","constructor","prototype"].includes(k))return;const data=read();data[k]=Object.fromEntries(keys.map(k=>[k,inputs[k].value]));write();refresh();select.value=k});const load=action("Indlæs",()=>{const data=read()[select.value];if(!data)return;for(const k of keys){const value=themeValue(data,k);if(value===undefined)continue;inputs[k].value=value;inputs[k].dispatchEvent(new Event("input",{bubbles:true}))}});const del=action("Slet tema",()=>{const data=read();delete data[select.value];write();refresh()});library.append(name,save,select,load,del);refresh();advanced.append(library);field.append(advanced);paint();e.append(field);}
