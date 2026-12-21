export const studioCSS = `
.editor{
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  inset:4px;padding:0;overflow:hidden;box-sizing:border-box;
  max-width:100%;min-width:0;min-height:0;background:var(--tl-surface);
}
.editor [hidden]{display:none!important}
.studio-header,.studio-body,.studio-footer,.studio-panel-stack,.studio-canvas{
  min-width:0;min-height:0;box-sizing:border-box;
}
.studio-header{padding:4px 8px;border-bottom:1px solid #ffffff24}
.studio-heading{display:flex;align-items:center;gap:6px;min-width:0}
.studio-heading h2{font-size:15px;margin:0;flex:1;overflow-wrap:anywhere}
.studio-nav{position:static;display:flex;flex-wrap:wrap;overflow:visible;gap:2px;padding:3px 0}
.studio-nav button,.editor button{margin:0;border-radius:6px;padding:4px 8px;min-width:0;min-height:40px;font-size:13px}
.studio-nav button{border-color:#ffffff36}
.studio-nav-select{display:none}
.studio-preview-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto auto;gap:4px;align-items:center}
.studio-navigation-row{display:flex;align-items:center;gap:8px;min-width:0}
.studio-navigation-row>.studio-preview-controls{flex:1;min-width:0}
.studio-navigation-row>.studio-nav-select{min-width:0}
.studio-preview-controls label{margin:0;min-width:0}
.studio-preview-controls select{width:100%;min-width:0}
.editor .studio-action-icon,.editor .studio-preview-controls button{min-width:44px}
.studio-body{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,2fr);overflow:hidden}
.studio-panel-stack,.studio-canvas{overflow:auto;overscroll-behavior:contain;overflow-x:hidden;padding:8px}
.studio-canvas{border-right:1px solid #ffffff24}
.studio-section{min-height:0;padding:0;min-width:0;overflow-wrap:anywhere}
.studio-section>*,.studio-section label,.studio-section fieldset,.studio-section details{min-width:0;max-width:100%;box-sizing:border-box}
.editor .studio-body[data-section="screens"]{grid-template-columns:minmax(0,1fr)}
.editor .studio-body[data-section="screens"]>.studio-canvas{display:none}
.studio-body[data-section="screens"]>.studio-panel-stack{border-left:0;padding:clamp(6px,1vw,18px)}
.editor .studio-body[data-template-library=true]{grid-template-columns:minmax(0,1fr)}
.editor .studio-body[data-template-library=true]>.studio-canvas{display:none}
.studio-body[data-template-library=true]>.studio-panel-stack{border-left:0;padding:clamp(6px,1.2vw,20px)}
.studio-body[data-template-library=true] .studio-section[data-section=layout]>:not(.studio-template-panel){display:none}
.studio-body[data-template-library=true] .studio-template-panel{max-width:1450px;margin-inline:auto}

.studio-screen-workspace{display:grid;grid-template-columns:minmax(240px,1fr) minmax(0,2fr);align-items:start;gap:8px 12px}
.studio-screen-workspace>[data-full]{grid-column:1/-1}
.studio-screen-quick{padding:10px 12px;border:1px solid #416683;border-radius:11px;background:#102840}
.studio-screen-quick h3{margin:0 0 4px;font-size:1.15rem}
.studio-screen-quick p{margin:4px 0}
.studio-screen-actions{display:flex;flex-wrap:wrap;gap:4px}
.studio-screen-actions>button{min-height:44px}
.studio-screen-quick [aria-label="Fjernskift"]>label:first-of-type{margin-top:8px}
.studio-screen-groups{border-top:1px solid #416683}
.studio-device-plan{padding:10px 0;margin-top:8px;border-block-start:1px solid #416683}
.studio-device-plan[hidden],.studio-device-plan [hidden]{display:none!important}
.studio-device-plan h3:focus{outline:none}
.studio-device-plan .device-plan-choice{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(100px,1fr);gap:8px;align-items:center}
.studio-device-plan .device-plan-choice>label{display:flex;align-items:center;min-height:44px;margin:0}
.studio-device-plan .device-plan-choice>label:last-child{display:block;font-size:.87em}
.studio-device-plan input[type=checkbox]{flex-shrink:0}
.studio-device-plan button:first-of-type{background:var(--tl-accent);color:#041224;font-weight:650}

.editor[data-compact=true][data-screen-home=true] .studio-preview-controls,
.editor[data-compact=true][data-screen-home=true] .studio-actions,
.editor[data-compact=true][data-screen-home=true] .studio-dock{display:none}
@media(min-width:751px){
  .studio-screen-quick>section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px}
  .studio-screen-quick>section>:not(label){grid-column:1/-1}
}
.editor[data-compact=true] .studio-screen-schedule{grid-row:2}
.editor[data-compact=true] .studio-screen-assignment{grid-row:3}
.studio-screen-workspace>details{background:#122840;border:1px solid #416683;border-radius:10px;padding:5px 9px}
.studio-screen-overview{padding:9px 10px;border:1px solid #416683;border-radius:11px;background:linear-gradient(130deg,#102c45,#061528);color:#eaf8ff}
.studio-screen-toolbar{display:flex;align-items:end;justify-content:space-between;gap:8px;flex-wrap:wrap}
.studio-screen-toolbar h2{margin:0 0 3px;font-size:1.16em}
.studio-screen-toolbar p{margin:0;color:#bdd8ed}
.studio-screen-toolbar label{flex:0 1 250px}
.studio-screen-workspace .tl-screen-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(204px,100%),1fr));list-style:none;padding:0;gap:9px;margin:9px 0 0}
.studio-screen-workspace .tl-screen-cards>li{min-width:0;overflow-wrap:anywhere;border-radius:10px;padding:9px;border:1px solid #386581;color:#e5f6ff;background:linear-gradient(135deg,#102f4e,#071527)}
.studio-screen-workspace .tl-screen-cards>li[data-primary=true]{border-color:#60dcff;box-shadow:inset 0 0 14px #0eaff233}
.tl-screen-heading{display:flex;align-items:center;justify-content:space-between;gap:7px;flex-wrap:wrap}
.tl-screen-heading h3{margin:0;font-size:15px}
.tl-screen-badge{border:1px solid currentColor;border-radius:20px;margin:0;padding:2px 7px;font-size:12px;font-weight:650;color:#ffd09b}
.tl-screen-badge[data-online=true]{color:#83f9b9}
.tl-screen-status{font-size:13px;margin:6px 0 0;color:#cce6fa}
.tl-screen-mini{position:relative;max-width:100%;height:clamp(62px,11vh,124px);margin:7px 0;border-radius:7px;border:1px solid #397297;background:#061427;overflow:hidden}
.tl-screen-mini svg{display:block;width:100%;height:100%}
.studio-screen-workspace .studio-week .week-badge{margin-block:4px}
@media(min-width:1050px){
  .studio-section[data-section="screens"]{max-width:1550px;margin:auto}
}
@media(max-width:750px){
  .studio-screen-workspace{grid-template-columns:minmax(0,1fr)}
  .studio-screen-toolbar label{flex:1 1 100%}
  .studio-screen-workspace .tl-screen-cards{grid-template-columns:minmax(0,1fr)}
}
.studio-section fieldset,.editor details{margin:4px 0;padding:4px 6px}
.studio-section label{margin:4px 0;gap:4px;align-items:center;overflow-wrap:anywhere}
.studio-section select,.studio-section textarea,.studio-section input:not([type=checkbox]):not([type=range]):not([type=color]):not([type=hidden]){
  max-width:100%;min-width:0;width:100%;box-sizing:border-box;padding:4px 6px;
}
.studio-section input[type=checkbox]{width:18px;height:18px;margin:5px}
.studio-section legend,.studio-section small{max-width:100%;overflow-wrap:anywhere}
.studio-section button{margin:3px 3px 3px 0}
.editor details>summary{min-height:36px;padding:6px 2px;box-sizing:border-box;overflow-wrap:anywhere}
.studio-layer-list{max-height:none}
.studio-selected-name{display:block;margin:3px 0;color:var(--tl-accent)}
.studio-layer-row{margin:3px 0}
.studio-layer-row button{margin:0;overflow-wrap:anywhere}
.studio-layer-drag{min-width:36px;min-height:40px}
.studio-card-picker{min-width:0;border:0;margin:0;padding:4px}
.studio-card-controls,.studio-card-actions{display:flex;flex-wrap:wrap;gap:4px}
.studio-card-controls>*{min-width:0;max-width:100%;flex:1 1 115px}
.studio-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr));gap:5px;max-height:175px;overflow:auto;margin-block:4px}
.studio-card-option{border:1px solid #ffffff38;min-width:0;padding:4px 6px;overflow-wrap:anywhere}
.studio-card-grip{display:grid;min-height:48px;align-content:start}
.studio-card-grip[draggable=true]{cursor:grab;touch-action:none}
.studio-card-grip ha-icon{color:var(--tl-accent)}
.studio-canvas-surface[data-card-drop=true]{outline:2px dashed var(--tl-accent)}
.studio-canvas-surface{width:100%;margin:5px 0;overflow:hidden;outline:2px solid var(--tl-accent);outline-offset:0}
.studio-canvas-surface::after{position:absolute;inset:0;border:1px dashed #fff9;z-index:35;content:"";pointer-events:none}
.studio-preview-dimensions{display:block;font-size:12px;min-height:16px;overflow-wrap:anywhere}
.studio-layout-shortcuts{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin:0 0 7px;padding:5px 6px;border:1px solid #416683;border-radius:9px;background:linear-gradient(130deg,#142c47,#071527)}
.editor .studio-layout-shortcuts button{background:#102641;color:#e5f7ff;border:1px solid #39678a;min-height:36px;font-weight:600;white-space:normal}
.editor .studio-layout-shortcuts button:first-child{background:#1270a9;border-color:#72d3ff}
.studio-body:not([data-layout=true]) .studio-layout-shortcuts{display:none}
.studio-target-context{min-width:0;display:flex;flex:1 1 190px;gap:5px 8px;align-items:center;flex-wrap:wrap}
.studio-target-context strong{overflow-wrap:anywhere}
.studio-target-context span{color:#c7e7fa;font-size:12px;border:1px solid currentColor;border-radius:15px;padding:2px 6px}
.studio-target-context [data-state=online]{color:#8bf9bd}
.studio-target-context [data-state=offline]{color:#ffd39e}
.studio-body[data-layout=true] .studio-preview-heading{background:#10253d;border:1px solid #426785;border-radius:9px;padding:5px 7px;color:#e6f4ff}
.studio-body[data-layout=true] .studio-canvas-surface{border-radius:8px;outline-offset:-1px}
.studio-body[data-layout=true] .studio-panel-stack .studio-section>details{border:1px solid #426785;border-radius:9px;background:#10253c;margin:0 0 7px;padding:4px 8px}
.studio-body[data-layout=true] .studio-selected-name{border-left:3px solid var(--tl-accent);padding:3px 7px;background:#193c58}
.studio-live-indicator{display:inline-block;font-size:12px;color:#8efab9;border:1px solid #3b9265;border-radius:14px;padding:2px 8px;margin-inline:8px;font-weight:600}
@media(max-width:660px){
  .editor .studio-layout-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-bottom:4px;padding:3px}
  .editor .studio-layout-shortcuts button{min-height:40px;padding:3px;font-size:12px;overflow-wrap:anywhere}
  .editor .studio-layout-shortcuts button[data-desktop=true]{display:none}
  .studio-target-context{flex-basis:100%}
}
.studio-preview-heading{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.studio-preview-heading output{flex:1;min-width:90px}
.studio-canvas-surface .layout-element:focus-visible{outline:3px solid var(--tl-accent);outline-offset:-4px}
.layout-element[data-inactive="true"]{pointer-events:none}
.layout-element[data-locked="true"]{touch-action:pan-y;cursor:pointer}
.studio-placement{display:flex;flex-wrap:wrap;gap:4px;margin:9px 0 4px;max-width:960px}
.studio-placement>div{display:grid;flex:1 1 270px;min-width:0;gap:4px;grid-template-columns:minmax(0,1fr) auto auto auto}
.studio-placement>div:last-child{grid-template-columns:minmax(0,1fr) repeat(4,44px)}
.editor .studio-placement select{min-width:0;width:100%;min-height:44px;padding:4px}
.editor .studio-placement button{min-width:44px;min-height:44px;touch-action:manipulation}
.editor .studio-placement button:disabled{cursor:default}
.editor .studio-placement button[data-arrow]{font-size:19px;padding:2px}
.studio-coordinates{display:block;font-size:13px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.studio-footer{position:static;padding:4px 8px;border-top:1px solid #ffffff24;display:grid;gap:2px}
.studio-actions,.studio-history{display:flex;align-items:center;gap:4px;flex-wrap:nowrap}
.studio-actions .studio-save{margin-inline-start:auto;background:var(--tl-accent);color:#101820;font-weight:700}
.studio-actions button:first-child{background:#233d56;color:#eef6ff}
.studio-actions .studio-save:first-child{background:var(--tl-accent);color:#101820}
.studio-action-icon{min-width:42px;font-size:19px!important}
.studio-status{font-size:12px;display:flex;flex-wrap:wrap;gap:2px 8px;max-height:44px;overflow:auto;overflow-wrap:anywhere}
.studio-status :empty{display:none}
@media(min-width:1050px) and (min-height:491px){
  .studio-header{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center}
  .studio-heading{display:contents}
  .studio-heading h2{grid-column:1;grid-row:1}
  .studio-navigation-row{grid-column:2;grid-row:1}
  .studio-heading .studio-action-icon{grid-column:3;grid-row:1}
}
@media(max-width:960px),(max-height:490px){
  .studio-nav{display:none}
  .studio-nav-select{display:block;width:100%}
  .studio-navigation-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,3fr);gap:4px}
}
.studio-compact-views{display:none}
.editor[data-compact="true"] .studio-header{display:block}
.editor[data-compact="true"] .studio-nav{display:none}
.editor[data-compact="true"] .studio-nav-select{display:block;width:100%;margin:0;min-height:40px}
.editor[data-compact="true"] .studio-navigation-row{display:grid;grid-template-columns:minmax(0,1fr);gap:3px}
.editor[data-compact="true"] .studio-compact-views:not([hidden]){
  display:flex;gap:4px;
}
.editor[data-compact="true"] .studio-compact-views>button{flex:1}
.editor[data-compact="true"] .studio-compact-views>button[aria-pressed="true"]{
  border-color:var(--tl-accent);background:var(--tl-accent);color:#101820;font-weight:700;
}
.editor[data-compact="true"] .studio-card-grid{max-height:125px}
.editor[data-compact="true"] .studio-body{
  grid-template-columns:minmax(0,1fr);
}
.editor[data-compact="true"] .studio-canvas{border:0}
.editor[data-compact="true"] .studio-body[data-layout="false"]>.studio-canvas,
.editor[data-compact="true"] .studio-body[data-layout="true"][data-view="controls"]>.studio-canvas,
.editor[data-compact="true"] .studio-body[data-layout="true"][data-view="preview"]>.studio-panel-stack{
  display:none;
}
.editor[data-compact="true"] .studio-actions{flex-wrap:wrap}
@media(max-height:490px){
  .editor .studio-header{max-height:36vh;overflow-y:auto;overscroll-behavior:contain}
  .editor .studio-heading h2{display:none}
  .editor .studio-heading{display:contents}
  .editor .studio-heading .studio-action-icon{grid-column:2;grid-row:1}
  .editor .studio-header,.editor[data-compact="true"] .studio-header{
    display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px;align-items:start
  }
  .editor .studio-navigation-row{grid-column:1;grid-row:1;grid-template-columns:minmax(120px,1fr) minmax(0,3fr)}
  .editor[data-compact="true"] .studio-navigation-row{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
  .editor[data-compact="true"] .studio-preview-controls{grid-column:1/-1}
  .studio-footer{display:flex;align-items:center;gap:6px}
  .studio-status{flex:1;min-width:0}
  .studio-actions{gap:8px}
}
.studio-side,.studio-dock{display:none}
@media(min-width:1200px) and (min-height:610px){
  .editor .studio-body{grid-template-columns:clamp(170px,14vw,245px) minmax(0,1.8fr) minmax(310px,1fr)}
  .editor .studio-body[data-section="screens"]{grid-template-columns:clamp(170px,14vw,245px) minmax(0,1fr)}
  .editor .studio-body[data-template-library=true]{grid-template-columns:clamp(170px,14vw,245px) minmax(0,1fr)}
  .studio-side{display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;padding:12px 8px;border-right:1px solid #477998;background:linear-gradient(150deg,#102b42,#04101e);color:#eafaff}
  .studio-side strong{margin:5px 3px}
  .studio-side button{width:100%;text-align:left;color:#eefaff;background:#0e2238;border:1px solid #305778;white-space:normal;overflow-wrap:anywhere;line-height:1.35;flex:none}
  .studio-side [aria-pressed=true]{background:linear-gradient(115deg,#075982,#0b3045);border-color:#5ce8ff;box-shadow:inset 0 0 10px #36cfff55}
  .studio-side .studio-targets{display:grid;grid-template-columns:minmax(0,1fr);gap:5px}
  .studio-panel-stack{border-left:1px solid #395e7e}
}
@media(max-width:660px) and (min-height:600px){
  .studio-dock{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;padding-top:4px}
  .editor .studio-dock button{min-height:46px;font-size:13px;font-weight:600;white-space:normal;padding:3px;overflow-wrap:anywhere}
  .editor .studio-dock button:last-child{font-size:11px}
  .editor .studio-dock button[aria-pressed=true]{background:var(--tl-accent);color:#041224}
  .editor .studio-compact-views button,.editor .studio-actions button,.editor .studio-section summary,.editor .studio-preview-controls select{min-height:44px}
}
@media(pointer:coarse){
  .editor button,.studio-layer-drag{min-height:44px}
  .editor details>summary{min-height:40px}
}
`;


// Keep the same DOM and editor draft when changing the narrow workspace view.
export function studioWorkspace(editor,body,canvas,panels,views,preview,controls,refresh){
  let layout=false,view="preview";
  const paint=()=>{
    body.dataset.layout=String(layout);
    body.dataset.view=view;
    views.hidden=!layout;
    preview.setAttribute("aria-pressed",String(view==="preview"));
    controls.setAttribute("aria-pressed",String(view==="controls"));
  };
  const show=next=>{
    if(!layout||(next!=="preview"&&next!=="controls")||next===view)return;
    view=next;
    paint();
    refresh();
  };
  preview.onclick=()=>show("preview");
  controls.onclick=()=>show("controls");
  return {
    show,
    section(name){
      layout=name==="Layout";
      body.dataset.section=name==="Skærme og tidsplan"?"screens":layout?"layout":"other";
      paint();
      body.scrollTop=0;panels.scrollTop=0;canvas.scrollTop=0;
    },
    resize(){
      const compact=String(editor.clientWidth>0&&editor.clientWidth<=660);
      if(editor.dataset.compact===compact)return;
      if(compact==="true"&&layout){
        const focused=editor.getRootNode()?.activeElement;
        if(focused&&panels.contains(focused))view="controls";
        if(focused&&canvas.contains(focused))view="preview";
        paint();
      }
      editor.dataset.compact=compact;
      refresh();
    },
  };
}

// Positions are percentages of the target board, independent of preview zoom.
export function studioStep(item,key,step){
  if(!item||item.settings.locked||!item.visible)return null;
  const horizontal=key==="ArrowLeft"||key==="ArrowRight";
  if(!horizontal&&key!=="ArrowUp"&&key!=="ArrowDown")return null;
  const axis=horizontal?"x":"y",start=item.box[axis],limit=100-item.box[horizontal?"w":"h"];
  const delta=(key==="ArrowLeft"||key==="ArrowUp")?-step:step;
  const value=Math.max(0,Math.min(limit,Math.round((start+delta)*1e6)/1e6));
  return Number.isFinite(value)&&Math.abs(value-start)>1e-7?{[axis]:value}:null;
}

export function studioPlacement(grid,{select,edit,move,layer}){
  const bar=document.createElement("div"),pick=document.createElement("select");
  const layers=document.createElement("div"),arrows=document.createElement("div");
  bar.className="studio-placement";
  bar.setAttribute("role","group");
  bar.setAttribute("aria-label","Lag og placering");
  pick.setAttribute("aria-label","Vælg lag");
  pick.onchange=()=>select(pick.value);
  layers.append(pick);
  const button=(row,text,label,action)=>{
    const el=document.createElement("button");
    el.type="button";el.textContent=text;el.title=label;
    el.setAttribute("aria-label",label);
    el.onclick=action;row.append(el);
    return el;
  };
  const back=button(layers,"−","Flyt ét lag tilbage",()=>layer(-1));
  const front=button(layers,"+","Flyt ét lag frem",()=>layer(1));
  button(layers,"Redigér","Redigér valgt element",edit);
  grid.setAttribute("aria-label","Flyttetrin");
  arrows.append(grid);
  const directions=[["ArrowLeft","←","venstre"],["ArrowUp","↑","op"],["ArrowDown","↓","ned"],["ArrowRight","→","højre"]];
  for(const [key,glyph,label] of directions){
    button(arrows,glyph,"Flyt "+label,()=>move(key,Number(grid.value))).dataset.arrow=key;
  }
  bar.append(layers,arrows);
  const coordinates=document.createElement("output");
  coordinates.className="studio-coordinates";
  const numbers=new Intl.NumberFormat("da-DK",{maximumFractionDigits:2});
  return {
    bar,coordinates,
    sync(sorted,active){
      bar.hidden=coordinates.hidden=!active;
      if(!active)return;
      const index=sorted.indexOf(active);
      back.disabled=index===0;front.disabled=index===sorted.length-1;
      pick.replaceChildren(...[...sorted].reverse().map(item=>new Option(
        (item.visible?"":"Skjult · ")+(item.settings.locked?"Låst · ":"")+item.name,item.id
      )));
      pick.value=active.id;
      for(const el of arrows.querySelectorAll("button"))el.disabled=!!active.settings.locked||!active.visible;
      this.position(active);
    },
    position(item){
      const {x,y,w,h}=item.box;
      coordinates.textContent="X "+numbers.format(x)+" % · Y "+numbers.format(y)+" % · "+numbers.format(w)+" × "+numbers.format(h)+" %";
    }
  };
}

// Shortcuts route to the same selection and edit handlers as the header.
export function studioShortcuts({target,body,footer,go}){
  const make=(tag,text,cls)=>{
    const el=document.createElement(tag);
    el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const button=(label,action)=>{
    const el=make("button",label);
    el.type="button";el.onclick=action;
    return el;
  };
  const side=make("aside","","studio-side"),list=make("div","","studio-targets");
  side.append(make("strong","Målskærme"),list,make("strong","Studio"));
  const dock=make("nav","","studio-dock");
  dock.setAttribute("aria-label","Genveje i Studio");
  const links=[];
  for(const [id,title,mobile] of [["layout","Layout","Layout"],["screens","Skærmoversigt","Skærme"],
    ["profiles","Gemte layouts"],["plan","Tidsstyring","Tidsplan"],["design","Designbibliotek","Design"],
    ["layers","Lagoversigt"],["properties","Egenskaber","Opsætning"]]){
    for(const host of mobile?[side,dock]:[side]){
      const link=button(host===dock?mobile:title,()=>go(id));
      if(host===dock&&id==="properties")link.setAttribute("aria-label","Indstillinger");
      host.append(link);
      links.push({id,link});
    }
  }
  body.prepend(side);footer.append(dock);
  function select(id){
    for(const entry of links)entry.link.setAttribute("aria-pressed",String(entry.id===id));
  }
  function refresh(){
    list.replaceChildren();
    for(const option of target.options){
      const choice=button(option.textContent,()=>{
        if(target.disabled||option.disabled||!target.contains(option))return;
        target.value=option.value;
        target.dispatchEvent(new Event("change",{bubbles:true}));
      });
      choice.disabled=target.disabled||option.disabled;
      choice.setAttribute("aria-pressed",String(option.selected));
      list.append(choice);
    }
    for(const {link,id} of links)link.disabled=target.disabled&&["screens","profiles","plan","design"].includes(id);
  }
  refresh();
  return {select,refresh};
}
