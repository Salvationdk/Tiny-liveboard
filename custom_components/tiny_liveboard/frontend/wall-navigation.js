const entries=[
  ["home","Overblik","view-dashboard-outline"],
  ["camera","Kameraer","cctv"],
  ["wall-weather","Vejr","weather-partly-cloudy"],
  ["news","Nyheder","newspaper-variant-outline"],
  ["calendar","Kalender","calendar-month-outline"],
  ["wall-offers","Tilbud","cart-outline"],
  ["wall-prices","Energi","lightning-bolt-outline"],
  ["devices","Smart Home","home-automation"],
];

function element(doc,tag,cls="",value=""){
  const node=doc.createElement(tag);
  if(cls)node.className=cls;
  if(value)node.textContent=value;
  return node;
}

function icon(doc,name){
  const node=element(doc,"ha-icon");
  node.setAttribute("icon","mdi:"+name);
  node.setAttribute("aria-hidden","true");
  return node;
}

// Keep actual controls and keyboard focus mounted when the clock or HA state updates.
export function morningNavigation(root, read, open){
  const doc=root.ownerDocument, brand=element(doc,"div","morning-nav-brand");
  const caption=element(doc,"div");
  caption.append(element(doc,"strong","","Tiny LiveBoard"),element(doc,"small","","INFOTAVLE"));
  brand.append(icon(doc,"home-outline"),caption);
  const nav=element(doc,"nav","morning-nav-items");
  nav.setAttribute("aria-label","Morgenoverblik");
  const hint=element(doc,"span","morning-nav-status");
  const buttons=new Map();
  for(const [key,label,glyph] of entries){
    const button=element(doc,"button","morning-nav-button");
    button.type="button";
    button.append(icon(doc,glyph),element(doc,"span","",label));
    button.onclick=()=>{
      if(!read().available.has(key))return;
      open(key);
      refresh();
    };
    buttons.set(key,button);
    nav.append(button);
  }
  root.replaceChildren(brand,nav,hint);
  function refresh(){
    const state=read();
    for(const [key,button] of buttons){
      button.disabled=!state.available.has(key);
      if(button.disabled)button.title="Ikke tilgængelig i denne visning";
      else button.removeAttribute("title");
      if(key===state.current)button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    }
    hint.textContent=state.quality;
  }
  refresh();
  return refresh;
}

export const morningNavigationCSS=`
.wall-status-content.morning-nav{grid-template-columns:max-content minmax(0,1fr) max-content;gap:8px;
  padding-left:max(6px,.8vw)!important;
  padding-right:calc(max(6px,.8vw) + var(--wall-toolbar-gutter,0px))!important;
  border-bottom:1px solid var(--wall-border)}
.morning-nav-brand{display:flex;align-items:center;gap:8px;padding-right:10px;border-right:1px solid var(--tl-accent,#60bfff);white-space:nowrap;line-height:1.04}
.morning-nav-brand ha-icon{--mdc-icon-size:clamp(23px,3vw,54px);color:var(--wall-text,#ecf7ff)}
.morning-nav-brand strong{display:block;font-size:clamp(14px,1.9vw,34px)}
.morning-nav-brand small{display:block;font-size:clamp(8px,.72vw,12px);letter-spacing:.15em}
.morning-nav-items{display:flex;align-items:center;gap:clamp(4px,.45vw,8px);min-width:0;
  overflow:auto;scrollbar-width:none;padding:4px 3px}
.morning-nav-items::-webkit-scrollbar{display:none}
.morning-nav-button{display:inline-flex;align-items:center;justify-content:center;gap:.45em;flex:1 0 auto;
  min-height:36px;padding:3px clamp(6px,.65vw,12px);font:inherit;font-size:clamp(12px,1.1vw,20px);
  white-space:nowrap;color:var(--wall-text,#eef7ff);border:1px solid var(--wall-border,#4c738f);
  border-radius:clamp(7px,.8vw,15px);background:var(--wall-surface,#0a2439);cursor:pointer}
.morning-nav-button ha-icon{--mdc-icon-size:1.15em}
.morning-nav-button[aria-current="page"]{border-color:var(--tl-accent,#70deff);
  background:var(--wall-surface-alt,#134363);box-shadow:inset 0 0 8px var(--tl-accent,#70deff)}
.morning-nav-button:disabled{opacity:.5;cursor:default}
.morning-nav-button:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
.morning-nav-status{font-size:clamp(9px,.74vw,14px);white-space:nowrap;border:1px solid var(--wall-border,#4c738f);
  border-radius:12px;padding:3px 6px}
@media(max-width:740px){.wall-status-content.morning-nav{grid-template-columns:minmax(0,1fr)}
  .morning-nav-brand,.morning-nav-status{display:none}.morning-nav-button{min-height:44px}}
@media(max-height:460px){.morning-nav-button{min-height:32px}}
`;
