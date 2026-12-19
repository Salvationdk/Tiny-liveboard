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
.studio-preview-controls{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px;align-items:center}
.studio-navigation-row{display:flex;align-items:center;gap:8px;min-width:0}
.studio-navigation-row>.studio-preview-controls{flex:1;min-width:0}
.studio-navigation-row>.studio-nav-select{min-width:0}
.studio-preview-controls label{margin:0;min-width:0}
.studio-preview-controls select{width:100%}
.studio-body{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,2fr);overflow:hidden}
.studio-panel-stack,.studio-canvas{overflow:auto;overscroll-behavior:contain;overflow-x:hidden;padding:8px}
.studio-canvas{border-right:1px solid #ffffff24}
.studio-section{min-height:0;padding:0;min-width:0;overflow-wrap:anywhere}
.studio-section>*,.studio-section label,.studio-section fieldset,.studio-section details{min-width:0;max-width:100%;box-sizing:border-box}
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
@media(max-width:720px),(max-height:490px){
  .studio-nav{display:none}
  .studio-nav-select{display:block;width:100%;margin-top:3px}
  .studio-navigation-row{display:grid;grid-template-columns:minmax(0,1fr);gap:3px}
}
.studio-compact-views{display:none}
.editor[data-compact="true"] .studio-header{display:block}
.editor[data-compact="true"] .studio-nav{display:none}
.editor[data-compact="true"] .studio-nav-select{display:block;width:100%;margin:0;min-height:40px}
.editor[data-compact="true"] .studio-navigation-row{display:grid;grid-template-columns:minmax(0,1fr);gap:3px}
.editor[data-compact="true"] .studio-preview-controls{
  display:flex;flex-wrap:wrap;gap:4px;
}
.editor[data-compact="true"] .studio-preview-controls label,
.editor[data-compact="true"] .studio-preview-controls>select{
  flex:1 1 112px;width:auto;min-width:0;max-width:100%;
}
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
@media(max-height:440px) and (min-width:661px){
  .studio-heading h2{font-size:12px}
  .studio-header{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,2fr);gap:3px 8px}
  .studio-heading{grid-column:1;grid-row:1}
  .studio-navigation-row{grid-column:2;grid-row:1;grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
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
