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

const paths={
  "home-outline":"M2 11 12 3l10 8M5 10v11h5v-6h4v6h5V10",
  "view-dashboard-outline":"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  cctv:"M3 7h15v11H3z M18 10l4-2v9l-4-2 M8 7l1-3h4l1 3",
  "weather-partly-cloudy":"M5 16a4 4 0 0 1 4-4 5 5 0 0 1 10 1h1a3 3 0 1 1 0 6H5a2 2 0 0 1 0-3 M8 10a3 3 0 1 1 5-3 M3 8h1 M8 2v2",
  "newspaper-variant-outline":"M4 4h16v16H4z M7 8h4v4H7z M14 8h3m-3 4h3m-10 4h10",
  "calendar-month-outline":"M3 6h18v15H3z M3 10h18 M7 3v5m10-5v5 M7 14h2m2 0h2m2 0h2m-10 3h2m2 0h2m2 0h2",
  "cart-outline":"M2 3h3l3 12h11l3-9H6 M9 19h.1 M18 19h.1",
  "lightning-bolt-outline":"M13 2 5 13h6l-1 9 9-12h-6z",
  "home-automation":"M2 11 12 3l10 8M5 10v11h14V10 M9 14h6m-3-3v6",
};
export function morningIcon(doc,name){
  const ns="http://www.w3.org/2000/svg";
  const picture=doc.createElementNS(ns,"svg"),path=doc.createElementNS(ns,"path");
  picture.setAttribute("class","morning-icon");picture.setAttribute("viewBox","0 0 24 24");
  picture.setAttribute("aria-hidden","true");picture.setAttribute("focusable","false");
  path.setAttribute("d",paths[name]);picture.append(path);return picture;
}

// Keep actual controls and keyboard focus mounted when the clock or HA state updates.
export function morningNavigation(root, read, open){
  const doc=root.ownerDocument, brand=element(doc,"div","morning-nav-brand");
  const caption=element(doc,"div");
  caption.append(element(doc,"strong","","Tiny LiveBoard"),element(doc,"small","","INFOTAVLE"));
  brand.append(morningIcon(doc,"home-outline"),caption);
  const nav=element(doc,"nav","morning-nav-items");
  nav.setAttribute("aria-label","Morgenoverblik");
  const hint=element(doc,"span","morning-nav-status");
  const buttons=new Map();
  for(const [key,label,glyph] of entries){
    const button=element(doc,"button","morning-nav-button");
    button.type="button";
    button.append(morningIcon(doc,glyph),element(doc,"span","",label));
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
    hint.hidden=!state.quality;
    hint.dataset.online=String(state.quality==="Online");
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
.morning-nav-brand .morning-icon{width:clamp(22px,2.4vw,47px);height:auto;color:var(--wall-text,#ecf7ff)}
.morning-nav-brand strong{display:block;font-size:clamp(14px,1.9vw,34px)}
.morning-nav-brand small{display:block;font-size:clamp(8px,.72vw,12px);letter-spacing:.15em}
.morning-nav-items{display:flex;align-items:center;gap:clamp(4px,.45vw,8px);min-width:0;
  overflow:auto;scrollbar-width:none;padding:4px 3px}
.morning-nav-items::-webkit-scrollbar{display:none}
.morning-nav-button{display:inline-flex;align-items:center;justify-content:center;gap:.45em;flex:1 0 auto;
  min-height:36px;padding:3px clamp(6px,.65vw,12px);font:inherit;font-size:clamp(12px,1.1vw,20px);
  white-space:nowrap;color:var(--wall-text,#eef7ff);border:1px solid var(--wall-border,#4c738f);
  border-radius:clamp(7px,.8vw,15px);background:var(--wall-surface,#0a2439);cursor:pointer}
.morning-icon{width:1.1em;height:1.1em;flex:none;vertical-align:middle}
.morning-icon path{fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
.morning-nav-button .morning-icon{width:1.05em;height:1.05em}
.morning-nav-status:not([hidden])::before{content:"";display:inline-block;width:.55em;height:.55em;background:#ffc889;border-radius:50%;margin-right:.45em}
.morning-nav-status[data-online=true]::before{background:#75ffc1;box-shadow:0 0 .45em #69e9ae}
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
