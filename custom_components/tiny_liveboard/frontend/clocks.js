export function refreshWidgetClock(body,widget,hass,morning=false){
  const now=new Date(),zone=widget.clockZone&&widget.clockZone!=="local"?widget.clockZone:hass.config?.time_zone||"UTC";
  const large=morning&&widget.clockStyle!=="analog";
  const sun=large?hass.states?.["sun.sun"]:null;
  const solar=sun&&!["unavailable","unknown"].includes(sun.state)?sun.attributes:null;
  const width=large?body.clientWidth:0,height=large?body.clientHeight:0;
  const key=[large,width,height,solar?.next_rising,solar?.next_setting,Math.floor(now.getTime()/(widget.clockSeconds?1000:60000)),zone,widget.clockFormat,widget.clockDate,widget.clockStyle,widget.clockDateStyle,widget.clockSeconds].join("/");
  if(body.clockKey===key)return;
  body.clockKey=key;
  const date=widget.clockDate===false?"":now.toLocaleDateString("da-DK",{timeZone:zone,dateStyle:widget.clockDateStyle||"long"});
  const time=now.toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit",...(widget.clockSeconds?{second:"2-digit"}:{}),hour12:widget.clockFormat==="12"});
  body.classList.toggle("tl-clock-analog",widget.clockStyle==="analog");
  body.classList.toggle("morning-clock",large);
  if(large){
    const digits=document.createElement("strong"),column=document.createElement("div");
    digits.textContent=time.replaceAll(".",":");
    const solarRows=solarTimes(solar,zone,now);
    const showSun=width>=360&&height>=125&&solarRows.length>0;
    const space=width-(showSun?Math.min(140,width*.3):0)-14;
    const size=Math.max(12,Math.floor(Math.min(height*(date ? .57 : .8),space/(digits.textContent.length*.64))));
    digits.style.fontSize=size+"px";
    column.append(digits);
    if(date&&height>=48){
      const label=document.createElement("small");
      label.textContent=width<260?now.toLocaleDateString("da-DK",{timeZone:zone,day:"numeric",month:"short"}):date;
      label.style.fontSize=Math.max(11,Math.min(22,height*.17,space/(label.textContent.length*.62)))+"px";
      column.append(label);
    }
    body.replaceChildren(column);
    if(showSun){
      const aside=document.createElement("aside");
      for(const row of solarRows){
        const line=document.createElement("div"),icon=document.createElement("ha-icon");
        icon.setAttribute("icon","mdi:weather-sunset-"+row.kind);
        icon.setAttribute("aria-hidden","true");
        const label=document.createElement("span");
        label.textContent=row.title;
        const value=document.createElement("b");
        value.textContent=row.time;
        label.append(value);line.append(icon,label);aside.append(line);
      }
      body.append(aside);
    }
    return;
  }
  if(widget.clockStyle!=="analog"){body.textContent=[date,time].filter(Boolean).join(" · ");return}
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("role","img");svg.setAttribute("aria-label",time);svg.classList.add("tl-analog-clock");
  const shape=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node);return node};
  shape("circle",{cx:50,cy:50,r:46,fill:"none",stroke:"currentColor","stroke-width":2});
  for(let i=0;i<12;i++){const a=i*Math.PI/6;shape("line",{x1:50+39*Math.sin(a),y1:50-39*Math.cos(a),x2:50+44*Math.sin(a),y2:50-44*Math.cos(a),stroke:"currentColor","stroke-width":2})}
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(now),get=k=>Number(parts.find(p=>p.type===k)?.value);
  const h=get("hour"),m=get("minute"),s=get("second");
  for(const [angle,length,width] of [[(h%12+m/60)*30,24,4],[m*6,35,2.5],...(widget.clockSeconds?[[s*6,40,1]]:[])]){
    shape("line",{x1:50,y1:50,x2:50,y2:50-length,transform:"rotate("+angle+" 50 50)",stroke:"currentColor","stroke-width":width,"stroke-linecap":"round"});
  }
  shape("circle",{cx:50,cy:50,r:3,fill:"currentColor"});
  body.replaceChildren(svg);if(date){const label=document.createElement("small");label.textContent=date;body.append(label)}
}

const keyName="tiny-liveboard-news-clock";
function clockSettings(){
  try{
    const options=JSON.parse(localStorage.getItem(keyName));
    return options&&typeof options==="object"&&!Array.isArray(options)?options:{};
  }catch{return {}}
}
export function newsClockEditor(board){
  const section=document.createElement("details"),summary=document.createElement("summary");
  summary.textContent="Nyhedsur på denne skærm";section.append(summary);
  const options=clockSettings();
  for(const [key,title,values] of [
    ["format","Tidsformat",[["","Følg kortet"],["24","24 timer"],["12","12 timer"]]],
    ["date","Dato",[["","Kort dato"],["long","Lang dato"],["hide","Skjul dato"]]],
    ["seconds","Sekunder",[["","Skjul sekunder"],["yes","Vis sekunder"]]],
  ]){
    const label=document.createElement("label"),select=document.createElement("select");
    label.textContent=title+" ";select.setAttribute("aria-label",title);
    for(const [id,name] of values)select.add(new Option(name,id));
    select.value=options[key]||"";
    select.onchange=()=>{
      options[key]=select.value;
      try{localStorage.setItem(keyName,JSON.stringify(options));board.refreshNewsWidgets?.()}
      catch{summary.textContent="Browseren kunne ikke gemme uret."}
    };
    label.append(select);section.append(label);
  }
  return section;
}

export function refreshNewsClock(box,widget,hass){
  const now=new Date(),timeZone=hass.config?.time_zone||"UTC",settings=clockSettings();
  const seconds=settings.seconds==="yes";
  const key=[Math.floor(now.getTime()/(seconds?1000:60000)),timeZone,widget.clockFormat,settings.format,settings.date,seconds].join("/");
  if(box.clockKey===key||!box.firstElementChild||!box.lastElementChild)return;
  box.clockKey=key;
  box.firstElementChild.textContent=now.toLocaleTimeString("da-DK",{timeZone,hour:"2-digit",minute:"2-digit",
    ...(seconds?{second:"2-digit"}:{}),hour12:(settings.format||widget.clockFormat)==="12"});
  box.lastElementChild.hidden=settings.date==="hide";
  box.lastElementChild.textContent=now.toLocaleDateString("da-DK",{timeZone,day:"numeric",month:settings.date==="long"?"long":"short",year:"numeric"});
  if(box.onclick)return;
  box.tabIndex=0;box.setAttribute("role","button");box.style.cursor="pointer";
  box.title="Åbn nyhedscenter";box.setAttribute("aria-label",box.title);
  box.onclick=async()=>{
    const board=box.getRootNode().host,tile=box.closest(".ha-widget");
    if(!board||!tile||board.previewMode||board.studioRequested||box.busy)return;
    box.busy=true;
    try{
      const {openWallView}=await import("./wall.js?v=0.1.78");
      if(box.isConnected&&board.mode==="normal"&&!tile.hidden)
        openWallView(board,"news",widget,tile.newsRenderedItems||[]);
    }catch{box.title="Nyhedscenteret kunne ikke åbnes. Prøv igen."}
    finally{box.busy=false}
  };
  box.onkeydown=event=>{
    if(event.key==="Enter"||event.key===" "){event.preventDefault();box.click()}
  };
}

export function solarTimes(solar,zone,now){
  const rows=[];
  for(const [key,kind,title] of [["next_rising","up","Solopgang"],["next_setting","down","Solnedgang"]]){
    const instant=Date.parse(solar?.[key]);
    if(!Number.isFinite(instant)||instant<now.getTime())continue;
    const time=new Date(instant).toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit",hour12:false});
    rows.push({kind,title,time:time.replace(".",":")});
  }
  return rows;
}

export const morningClockCSS=`
.ha-widget>.widget-content.morning-clock{display:flex;align-items:center;justify-content:center;overflow:hidden;padding:0;
  background:radial-gradient(ellipse at 38% 90%,#14567870,transparent 65%),linear-gradient(140deg,#071d32,#04101d)}
.morning-clock>div{flex:1;min-width:0;text-align:center}
.morning-clock strong{display:block;color:var(--tl-text);font-weight:600;letter-spacing:-.045em;line-height:1;font-variant-numeric:tabular-nums}
.morning-clock small{display:block;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.morning-clock aside{width:30%;max-width:140px;border-left:1px solid #427995;font-size:12px}
.morning-clock aside div{display:flex;align-items:center;justify-content:center;gap:6px;padding:5px 0}
.morning-clock aside b{display:block;font-size:1.35em}
.morning-clock ha-icon{color:#ffcb54;--mdc-icon-size:24px}
`;
