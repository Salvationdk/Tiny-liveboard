function clockZone(zone){
  try{new Intl.DateTimeFormat("da-DK",{timeZone:zone}).format(0);return zone}catch{return "UTC"}
}
export function refreshWidgetClock(body,widget,hass){
  const now=new Date(),zone=clockZone(widget.clockZone&&widget.clockZone!=="local"?widget.clockZone:hass.config?.time_zone||"UTC");
  const key=[Math.floor(now.getTime()/(widget.clockSeconds?1000:60000)),zone,widget.clockFormat,widget.clockDate,widget.clockStyle,widget.clockDateStyle,widget.clockSeconds].join("/");
  if(body.clockKey===key)return;
  body.clockKey=key;
  const date=widget.clockDate===false?"":now.toLocaleDateString("da-DK",{timeZone:zone,dateStyle:["short","long","full"].includes(widget.clockDateStyle)?widget.clockDateStyle:"long"});
  const time=now.toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit",...(widget.clockSeconds?{second:"2-digit"}:{}),hour12:widget.clockFormat==="12"});
  body.classList.toggle("tl-clock-analog",widget.clockStyle==="analog");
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

export function refreshNewsClock(box,widget,hass){
  const now=new Date(),timeZone=clockZone(hass.config?.time_zone||"UTC");
  const key=[Math.floor(now.getTime()/60000),timeZone,widget.clockFormat].join("/");
  if(box.clockKey===key||!box.firstElementChild||!box.lastElementChild)return;
  box.clockKey=key;
  box.firstElementChild.textContent=now.toLocaleTimeString("da-DK",{timeZone,hour:"2-digit",minute:"2-digit",hour12:widget.clockFormat==="12"});
  box.lastElementChild.textContent=now.toLocaleDateString("da-DK",{timeZone,day:"numeric",month:"short",year:"numeric"});
}
