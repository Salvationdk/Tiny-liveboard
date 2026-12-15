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
.studio-actions,.studio-history{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}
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
@media(max-width:660px){
  .studio-card-grid{max-height:180px}
  .studio-preview-controls{grid-template-columns:minmax(0,1fr) auto;grid-auto-flow:row}
  .studio-card-actions>*{flex:1 1 130px;overflow-wrap:anywhere}
  .studio-section input,.studio-section select,.studio-section textarea{font-size:16px}
  .studio-actions .studio-save{flex:1 1 auto}
  .studio-layer-row button{min-width:0;white-space:normal}
  .studio-body{display:block;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain}
  .studio-panel-stack,.studio-canvas{overflow:visible}
  .studio-canvas{border:0}
  .studio-body[data-layout="false"] .studio-canvas{display:none}
}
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
