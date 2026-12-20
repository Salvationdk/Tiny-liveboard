// Feed only the articles and widgets already permitted on this board.
export function articlePhoto(value){
  if(typeof value!=="string")return "";
  try{
    const url=new URL(value);
    return url.protocol==="https:"&&!url.username&&!url.password?url.href:"";
  }catch{return ""}
}

export function quickAction(widget,hass,preview){
  const entity=widget?.entity;
  if(preview!==false||typeof hass?.callService!=="function"||
    typeof entity!=="string"||!/^[a-z_]+\.[a-z0-9_]+$/.test(entity)||widget.hidden||widget.removed)return null;
  const domain=entity.split(".")[0],state=hass.states?.[entity]?.state;
  if(!state||["unknown","unavailable"].includes(state))return null;
  const toggle=widget.kind==="toggle"&&["light","switch","fan","input_boolean"].includes(domain);
  const press=widget.kind==="button"&&["button","input_button"].includes(domain);
  const service=toggle?"toggle":press?"press":null;
  if(!service||!hass.services?.[domain]?.[service])return null;
  return [domain,service,{entity_id:entity}];
}

const css=`
:host{display:block;width:100%;height:100%;min-width:0;color:#f2fbff;font:14px/1.18 system-ui,sans-serif}
*{box-sizing:border-box}
section{height:100%;display:flex;flex-direction:column;overflow:hidden;border:1px solid #3c96be;border-radius:14px;padding:0 9px 8px;background:linear-gradient(110deg,#061522,#0b2539 55%,#05131f);box-shadow:inset 0 0 17px #119cd342,inset 0 1px 3px #79e1ff80}
header{display:flex;align-items:center;gap:8px;min-height:20%;max-height:42px;font-size:1.16em;font-weight:600;border-bottom:1px solid #387590;margin-bottom:5px}
ha-icon{--mdc-icon-size:1.43em;flex:none}
button{color:inherit;background:none;border:0;text-align:left;padding:0;cursor:pointer;font:inherit;min-width:0}
button:disabled{cursor:default}
button:focus-visible{outline:2px solid #6befff;outline-offset:-2px}
main{flex:1;min-height:0;display:flex;gap:8px}
article{flex:1;min-width:0;position:relative}
.lead{display:flex;gap:10px;width:100%;height:100%}
img{display:block;flex:none;width:35%;height:100%;min-width:0;object-fit:contain;object-position:center;background:#081823;border-radius:9px}
.copy{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0;height:100%}
b,span,small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
b{font-size:1.27em;line-height:1.12}
span{-webkit-line-clamp:3}
small{font-size:.84em;-webkit-line-clamp:1;color:#c6dfea}
.lead small{margin-top:auto;min-height:26px;padding-right:108px;line-height:26px}
nav{display:flex;align-items:center;position:absolute;bottom:0;right:0;border-radius:14px;background:#082339;box-shadow:0 0 10px #22c5ff57}
nav button{text-align:center;width:34px;height:32px;font-size:1.5em}
aside{width:34%;display:grid;grid-auto-rows:minmax(0,1fr);gap:4px;border-left:1px solid #366785;padding-left:7px}
aside button{display:flex;align-items:center;gap:6px;font-size:.86em;overflow:hidden}
aside img{width:31%;border-radius:5px}
aside span{-webkit-line-clamp:2}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(46px,1fr);gap:4px;overflow:auto}
.grid button{display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid #248fbc;border-radius:10px;background:linear-gradient(135deg,#102f47,#051727);padding:3px}
.grid button:nth-child(4n+3),.grid button:nth-child(4n+4),.grid button:nth-child(n+5){background:linear-gradient(120deg,#093333,#051824);border-color:#168c80}
.grid button.on{background:linear-gradient(120deg,#028abf,#01405e);box-shadow:inset 0 0 14px #00ceff;border-color:#94faff}
.grid button.offline{border-color:#526b78;color:#b0bec6;background:#142534}
.grid span{min-width:0;-webkit-line-clamp:1}
.grid small{color:inherit}
.grid ha-icon{--mdc-icon-size:1.85em}
.compact{font-size:12px;padding:0 5px 5px}
.compact header{min-height:25px}
.compact aside,.short .summary{display:none}
.compact .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.compact nav button{width:40px;height:38px}
.compact .lead small{padding-right:110px;min-height:38px}
.short .grid,.medium .grid{font-size:12px;gap:3px}
.short .grid button,.medium .grid button{gap:3px}
.short .lead b{font-size:1.09em}
.short aside button:nth-child(3){display:none}
.grid span{-webkit-line-clamp:2;line-height:1.13}
.home-summary{padding:0 7px 5px}
.home-summary .grid{grid-template-columns:1fr;grid-auto-rows:minmax(28px,auto);align-content:start;gap:0}
.home-summary .grid button{justify-content:flex-start;min-height:0;border:0;border-radius:0;border-bottom:1px solid #366785;background:transparent;padding:2px 3px;text-align:left}
.home-summary .grid button>div{flex:1;display:flex;align-items:center;justify-content:space-between;gap:6px}
.home-summary .grid small{flex:none;display:block;font-weight:600;white-space:nowrap}
.mist-quick .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.symbol,.grid .symbol{display:block;width:1.45em;flex:none;line-height:0}
.grid .symbol{width:1.85em}
.grid button.on .symbol,.grid button.on ha-icon{filter:drop-shadow(0 0 5px #93f6ff)}
.tiny{padding:4px;font-size:13px}
.tiny header,.tiny aside,.tiny .summary,.tiny small{display:none}
.home-summary header{min-height:25px;display:flex}
.tiny .lead{gap:5px;align-items:center}
.tiny .paged .lead{width:calc(100% - 44px)}
.tiny .lead img{width:30%;max-width:65px}
.tiny .copy{justify-content:center}
.tiny .lead b{font-size:13px;-webkit-line-clamp:3}
.tiny nav{top:0;width:42px;border-radius:8px;box-shadow:none}
.tiny nav button:first-child{display:none}
.tiny nav button:last-child{width:100%;height:100%;font-size:24px}
.launch{display:flex;align-items:center;justify-content:center;gap:6px;flex:1;background:linear-gradient(120deg,#094872,#083539);border-radius:9px;font-weight:600}
.launch[hidden]{display:none}
dialog{box-sizing:border-box;width:min(460px,94vw);max-height:92vh;padding:12px;border:1px solid #56d9ff;border-radius:14px;color:#effaff;background:#051829;font:15px/1.2 system-ui}
dialog::backdrop{background:#010a18c9}
dialog header{justify-content:space-between;margin-bottom:10px;min-height:48px}
dialog header button{width:44px;height:44px;font-size:25px;text-align:center}
dialog .grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(66px,auto);gap:7px}
dialog .grid small{font-size:14px}
dialog .grid button{min-height:64px}
dialog .grid ha-icon{--mdc-icon-size:24px}
`;
function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
const outlines=new Map(Object.entries({
  "lightbulb-outline":"M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 21h4",
  television:"M2 4h20v13H2zM12 17v3M8 20h8",
  power:"M12 2v10M7 5a9 9 0 1 0 10 0",
  thermometer:"M9 14V5a3 3 0 1 1 6 0v9a5 5 0 1 1-6 0M12 10v8",
  fan:"M12 12C2 4 15-3 15 6zM12 12C20 2 27 15 18 15zM12 12C22 20 9 27 9 18zM12 12C4 22-3 9 6 9z",
  "shield-check-outline":"M12 2l9 4q0 12-9 16Q3 18 3 6zM8 12l3 3 5-6",
  flash:"M14 2L4 14h7l-1 8 10-12h-7z",
  garage:"M2 21V8l10-6 10 6v13M6 21V10h12v11M6 14h12M6 18h12",
  rss:"M3 4a17 17 0 0 1 17 17M3 11a10 10 0 0 1 10 10M4 19h1v1H4z",
  "briefcase-outline":"M2 7h20v14H2zM8 7V3h8v4M2 12h20M12 12v3"
}));
function icon(name){
  const path=typeof name==="string"&&name.startsWith("mdi:")&&outlines.get(name.slice(4));
  if(path){
    const glyph=el("span",null,"symbol");
    glyph.setAttribute("aria-hidden","true");
    glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    return glyph;
  }
  const glyph=el("ha-icon");
  glyph.setAttribute("icon",name);glyph.setAttribute("aria-hidden","true");
  return glyph;
}
function frame(host,title,symbol,grid=false,variant=""){
  const shell=el("div"),root=shell.attachShadow({mode:"open"});
  const section=el("section"),header=el("header"),body=el("main");
  if(variant)section.classList.add(variant);
  header.append(icon(symbol),title);
  if(grid)body.className="grid";
  section.append(header,body);
  root.append(el("style",css),section);
  host.append(shell);
  let dialog,launch;
  if(grid&&variant!=="home-summary"){
    launch=el("button",null,"launch");
    launch.type="button";launch.hidden=true;
    launch.append(icon("mdi:gesture-tap-button"),"Hurtigvalg ›");
    launch.setAttribute("aria-haspopup","dialog");
    dialog=el("dialog");
    dialog.setAttribute("aria-label","Hurtigbetjening");
    const top=el("header","Hurtigbetjening"),close=el("button","×");
    close.type="button";close.setAttribute("aria-label","Luk hurtigvalg");
    close.onclick=()=>dialog.close();
    launch.onclick=()=>{if(!dialog.open)dialog.showModal()};
    top.append(close);dialog.append(top);section.append(launch);root.append(dialog);
  }
  const observer=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    const tiny=grid?variant==="mist-quick"?height<105||width<155:height<126||(width<410&&height<234):height<119||width<300;
    section.classList.toggle("medium",grid&&width<490);
    section.classList.toggle("tiny",tiny);
    if(launch&&launch.hidden===tiny){
      if(dialog.open)dialog.close();
      launch.hidden=!tiny;
      (tiny?dialog:section).append(body);
    }
    section.classList.toggle("compact",entry.contentRect.width<(grid?410:525));
    section.classList.toggle("short",entry.contentRect.height<166);
  });
  observer.observe(shell);
  return {body,destroy(){observer.disconnect();if(dialog?.open)dialog.close();shell.remove()}};
}
function story(item,lead,open,zone){
  const button=el("button",null,lead?"lead":"");
  button.type="button";button.disabled=typeof open!=="function";
  button.onclick=()=>open(item);
  const src=articlePhoto(item.image);
  if(src){
    const image=el("img");
    image.alt="";image.referrerPolicy="no-referrer";
    image.onerror=()=>image.remove();
    image.src=src;button.append(image);
  }
  const copy=el("div",null,lead?"copy":"");
  copy.append(el(lead?"b":"span",item.title));
  if(lead&&(item.summary||item.description||item.body)){
    copy.append(el("span",String(item.summary||item.description||item.body).slice(0,240),"summary"));
  }
  let date="";
  if(Number.isFinite(item.published)){
    try{date=new Date(item.published*1000).toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit"})}catch{}
  }
  copy.append(el("small",[item.publisher||item.source,date].filter(Boolean).join(" · ")));
  button.append(copy);
  return button;
}

export function mountMorningNews(host){
  const {body,destroy}=frame(host,"Seneste nyheder","mdi:rss");
  let items=[],index=0,zone,open,signature;
  function paint(){
    body.replaceChildren();
    if(!items.length){body.textContent="Ingen nyheder tilgængelige";return}
    const article=el("article");
    article.append(story(items[index],true,open,zone));
    body.append(article);
    if(items.length===1)return;
    article.className="paged";
    const nav=el("nav"),aside=el("aside");
    for(const dir of [-1,1]){
      const button=el("button",dir<0?"‹":"›");
      button.type="button";button.setAttribute("aria-label",dir<0?"Forrige nyhed":"Næste nyhed");
      button.onclick=()=>{
        index=(index+dir+items.length)%items.length;
        paint();
        body.querySelector(dir<0?"nav button:first-child":"nav button:last-child").focus({preventScroll:true});
      };
      if(dir===1)nav.append(el("small",(index+1)+" / "+items.length));
      nav.append(button);
    }
    article.append(nav);
    for(let i=1;i<Math.min(4,items.length);i++)aside.append(story(items[(index+i)%items.length],false,open,zone));
    body.append(aside);
  }
  return {destroy,update(data){
    const next=(Array.isArray(data.items)?data.items:[]).filter(item=>item?.title);
    const key=JSON.stringify([data.zone,typeof data.openArticle,next]);
    if(key===signature&&open===data.openArticle)return;
    signature=key;zone=data.zone;open=data.openArticle;
    const old=items[index];
    index=Math.max(0,next.findIndex(item=>old&&(old.url?item.url===old.url:item.title===old.title)));
    items=next;paint();
  }};
}

const states=new Map(Object.entries({
  on:"Tændt",off:"Slukket",closed:"Lukket",open:"Åben",opening:"Åbner",closing:"Lukker",
  disarmed:"Frakoblet",armed_home:"Hjemme",armed_away:"Ude",armed_night:"Nat",triggered:"Alarm",
  playing:"Afspiller",paused:"På pause",idle:"Inaktiv",heat:"Varme",cool:"Køling",auto:"Auto"
}));
const icons={light:"lightbulb-outline",switch:"power",fan:"fan",climate:"thermometer",sensor:"flash",
  media_player:"television",cover:"garage",alarm_control_panel:"shield-check-outline"};
export function mountMorningControls(host,title="Smart Home – Hurtigbetjening"){
  const summary=title==="Hjemmet";
  const variant=summary?"home-summary":title==="Hurtigvalg"?"mist-quick":"";
  const {body,destroy}=frame(host,title,summary?"mdi:home-outline":"mdi:briefcase-outline",true,variant);
  const busy=new Set(),failed=new Set();
  let current,signature,disposed=false;
  function paint(){
    if(disposed)return;
    const {widgets,hass}=current,preview=summary||current.preview;
    const rows=(Array.isArray(widgets)?widgets:[]).filter(w=>typeof w?.entity==="string"&&w.entity&&!w.hidden&&!w.removed).slice(0,8);
    const key=JSON.stringify(rows.map(w=>[w.entity,w.title,hass?.states?.[w.entity]?.state,
      hass?.states?.[w.entity]?.attributes?.friendly_name,hass?.states?.[w.entity]?.attributes?.unit_of_measurement,
      hass?.states?.[w.entity]?.attributes?.icon,hass?.states?.[w.entity]?.attributes?.device_class,
      quickAction(w,hass,preview),busy.has(w.entity),failed.has(w.entity)]));
    if(key===signature)return;
    signature=key;body.replaceChildren();
    if(!rows.length)body.textContent=summary?"Ingen målinger valgt":"Ingen hurtigvalg konfigureret";
    for(const w of rows){
      const id=w.entity,state=hass?.states?.[id],domain=id.split(".")[0],value=state?.state;
      const action=quickAction(w,hass,preview);
      const offline=!value||["unavailable","unknown"].includes(value);
      const name=w.title||state?.attributes?.friendly_name||id;
      const btn=el("button",null,offline?"offline":value==="on"?"on":"");
      btn.type="button";btn.disabled=!action||busy.has(id);
      const label=el("div");
      label.style.minWidth="0";
      const text=offline?"Utilgængelig":busy.has(id)?"Sender…":failed.has(id)?"Fejl – prøv igen":
        (domain!=="sensor"&&states.get(value))||[value,state.attributes?.unit_of_measurement].filter(Boolean).join(" ");
      label.append(el("span",name),el("small",text));
      btn.title=name+" · "+text+(action?"":" · Kun visning");
      btn.append(icon(state?.attributes?.icon||(state?.attributes?.device_class==="temperature"?"mdi:thermometer":"mdi:"+(icons[domain]||"gesture-tap-button"))),label);
      btn.onclick=async()=>{
        const args=quickAction(w,current.hass,summary||current.preview);
        if(!args||busy.has(id)||disposed||!body.contains(btn))return;
        busy.add(id);failed.delete(id);paint();
        try{await current.hass.callService(...args)}catch{failed.add(id)}
        finally{busy.delete(id);paint()}
      };
      body.append(btn);
    }
  }
  return {update(data){current=data;paint()},destroy(){disposed=true;destroy()}};
}
