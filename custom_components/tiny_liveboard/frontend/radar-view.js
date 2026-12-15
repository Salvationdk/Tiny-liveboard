import {el,button} from "./wall-utils.js?v=0.1.54";
export function radarFrameCache(load, maxBytes=16*1024*1024, maxFrames=12){
  const entries=new Map(), pending=new Map();let bytes=0, closed=false;
  return {async get(id){
    if(closed)throw Error("Radar closed");
    if(entries.has(id)){const data=entries.get(id);entries.delete(id);entries.set(id,data);return data}
    if(pending.has(id))return pending.get(id);
    const request=Promise.resolve().then(()=>load(id)).then(data=>{
      if(!data||typeof data.png!=="string"||!data.png)throw Error("Missing PNG");
      const size=data.png.length*2;
      if(!closed&&size<=maxBytes){while(entries.size&&(entries.size>=maxFrames||bytes+size>maxBytes)){const key=entries.keys().next().value;bytes-=entries.get(key).png.length*2;entries.delete(key)}entries.set(id,data);bytes+=size}
      return data;
    }).finally(()=>pending.delete(id));
    pending.set(id,request);return request;
  },clear(){closed=true;entries.clear();pending.clear();bytes=0}};
}
export function radarView(root,board,dialog,header,design={}) {
  const interval=Math.max(200,Math.min(2000,Number(design.radarSpeed)||700));
  const panel=el("section","","tl-radar"), controls=el("div","","tl-radar-controls");
  const viewport=el("div","","tl-radar-viewport"), layer=el("div","","tl-radar-layer");
  const image=el("img"); image.alt="DMI nedbørsradar";image.style.opacity=String((design.radarOpacity??100)/100);
  const marker=el("span","⌂","tl-radar-home"); marker.hidden=true;
  const ns="http://www.w3.org/2000/svg";
  const overlay=document.createElementNS(ns,"svg");overlay.setAttribute("viewBox","0 0 1000 1000");overlay.setAttribute("preserveAspectRatio","none");overlay.classList.add("tl-radar-overlay");overlay.setAttribute("aria-hidden","true");
  layer.append(image,overlay,marker);viewport.append(layer);
  function shape(tag,attrs,label=""){const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));if(label)node.textContent=label;overlay.append(node);return node}
  function drawMap(meta){
    overlay.replaceChildren();
    for(const line of meta.outlines||[])shape("polyline",{points:line.filter(p=>p.every(Number.isFinite)).map(p=>p.map(v=>v*1000).join(',')).join(' '),fill:'none',stroke:'#c4d5dc','stroke-width':1.5,'vector-effect':'non-scaling-stroke'});
    if(!design.radarHideGrid)for(const line of meta.grid||[])shape("polyline",{points:line.filter(p=>p.every(Number.isFinite)).map(p=>p.map(v=>v*1000).join(",")).join(" "),fill:"none",stroke:"#a7c3d4","stroke-opacity":".3","stroke-width":"1","vector-effect":"non-scaling-stroke"});
    if(!design.radarHideCities)for(const city of meta.cities||[]){const [x,y]=city.point.map(v=>v*1000);if(x<0||x>1000||y<0||y>1000)continue;shape("circle",{cx:x,cy:y,r:3,fill:"#fff"});shape("text",{x:x+7,y:y-5,fill:"#fff","font-size":15,stroke:"#182b3a","stroke-width":3,"paint-order":"stroke"},city.name)}
  }
  let lightningCache=null;
  async function drawLightning(frame,token,meta){
    if(!design.radarLightning)return;
    try{const key=JSON.stringify([meta.projection,meta.bounds]);
      if(!lightningCache||lightningCache.key!==key||Date.now()-lightningCache.time>120000){const request=api("radar_lightning",{scan:frame.id});const entry={key,time:Date.now(),request};lightningCache=entry;request.catch(()=>{if(lightningCache===entry)lightningCache=null})}
      const data=await lightningCache.request;if(closed||token!==generation)return;
      if(data.unavailable)status.textContent+=" · Lyn utilgængelige";else if(data.stale)status.textContent+=" · Ældre lyndata";
      if(data.truncated)status.textContent+=" · Begrænset lyndækning";
      for(const p of data.observations||[]){const age=(Date.parse(frame.datetime)-Date.parse(p.observed))/60000;if(!Number.isFinite(age)||age<0||age>60)continue;shape("circle",{cx:p.x*1000,cy:p.y*1000,r:4,fill:age<10?"#fff":age<30?"#ffe05a":"#ff8b38",stroke:"#222","stroke-width":1})}
    }catch{if(!closed&&token===generation)status.textContent+=" · Lyn utilgængelige"}
  }
  const status=el("p","Henter DMI-radar…","wall-muted");
  const slider=el("input");slider.type="range";slider.min="0";slider.max="0";slider.value="0";
  slider.setAttribute("aria-label","Radartidspunkt");
  let frames=[], index=0, generation=0, playing=false, timer=null, zoom=1, closed=false;
  const profile=board.newsProfileName();
  const api=(type,extra={})=>board._hass.callWS({type:"tiny_liveboard/"+type,profile,...extra});
  const cache=radarFrameCache(scan=>api("radar_image",{scan}));
  const play=button("▶ Afspil",()=>{playing?stop():start()});
  let playbackToken=0;
  function stop(){playing=false;playbackToken++;clearTimeout(timer);play.textContent="▶ Afspil"}
  function start(){if(playing||frames.length<2||closed)return;playing=true;play.textContent="Ⅱ Pause";void tick(++playbackToken)}
  async function tick(token){if(!playing||closed||token!==playbackToken||frames.length<2)return;if(document.hidden){timer=setTimeout(()=>tick(token),1000);return}await show((index+1)%frames.length);if(playing&&!closed&&token===playbackToken)timer=setTimeout(()=>tick(token),interval)}
  let panX=0,panY=0,drag=null;
  function transform(){layer.style.transform="translate("+panX+"px,"+panY+"px) scale("+zoom+")"}
  function scale(value){zoom=Math.max(1,Math.min(4,value));if(zoom===1){panX=0;panY=0}transform()}
  viewport.style.touchAction="none";
  viewport.onpointerdown=e=>{if(zoom===1)return;drag=[e.clientX-panX,e.clientY-panY];viewport.setPointerCapture(e.pointerId)};
  viewport.onpointermove=e=>{if(!drag)return;const x=viewport.clientWidth*(zoom-1)/2,y=viewport.clientHeight*(zoom-1)/2;panX=Math.max(-x,Math.min(x,e.clientX-drag[0]));panY=Math.max(-y,Math.min(y,e.clientY-drag[1]));transform()};
  viewport.onpointerup=viewport.onpointercancel=()=>{drag=null};
  async function show(i){
    if(closed||!frames[i])return;
    index=i;slider.value=String(i);const token=++generation, frame=frames[i];
    status.textContent="Henter "+new Date(frame.datetime).toLocaleTimeString("da-DK")+"…";
    try{
      const data=await cache.get(frame.id);
      if(closed||token!==generation)return;
      if(typeof data.png!=="string"||!data.png)throw Error("Missing PNG");
      image.src="data:image/png;base64,"+data.png;
      drawMap(data.metadata||{});
      void drawLightning(frame,token,data.metadata||{});
      const home=data.metadata?.home;
      marker.hidden=!!design.radarHideHome||!home?.visible;
      if(home?.visible){marker.style.left=100*home.x+"%";marker.style.top=100*home.y+"%"}
      status.textContent="DMI · "+new Date(frame.datetime).toLocaleString("da-DK")+" · Reflektivitet (dBZ)"+(frame.stale?" · Forældede data (DMI utilgængelig)":"");
    }catch{if(!closed&&token===generation){status.textContent="Radarbilledet kunne ikke hentes.";image.removeAttribute("src");overlay.replaceChildren();marker.hidden=true;stop()}}
  }
  let refreshing=false;
  async function refresh(){
    if(refreshing||closed)return;refreshing=true;clearTimeout(seekTimer);
    stop();const token=++generation;
    try{const data=await api("radar_frames");if(closed||token!==generation)return;
      frames=Array.isArray(data.frames)?data.frames:[];slider.max=String(Math.max(0,frames.length-1));
      if(frames.length){await show(frames.length-1);if(design.radarAutoPlay&&!closed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start();}else{status.textContent="Ingen radarbilleder tilgængelige.";image.removeAttribute("src");overlay.replaceChildren();marker.hidden=true}
    }catch{if(!closed&&token===generation)status.textContent="DMI-radar er utilgængelig."}finally{refreshing=false}
  }
  let seekTimer;slider.oninput=()=>{stop();clearTimeout(seekTimer);generation++;seekTimer=setTimeout(()=>void show(Number(slider.value)),120)};
  const full=button("⛶ Fuldskærm",()=>{panel.classList.toggle("tl-radar-full");full.textContent=panel.classList.contains("tl-radar-full")?"Afslut fuldskærm":"⛶ Fuldskærm"});
  controls.append(play,button("−",()=>scale(zoom-.5)),button("+",()=>scale(zoom+.5)),button("Nulstil",()=>scale(1)),full,button("Opdater",()=>void refresh()));
  const legend=el("div","","tl-radar-legend");
  for(const [dbz,color] of [[5,"#5ab4ff"],[15,"#2d7df0"],[25,"#1ebe73"],[35,"#f5dc2d"],[45,"#f5781e"],[55,"#dc2332"],[65,"#aa2dd2"]]){
    const item=el("span",String(dbz));item.style.borderBottom="5px solid "+color;legend.append(item)
  }
  panel.append(controls,viewport,slider,status,legend);
  root.append(panel);
  const refreshTimer=design.radarAutoRefresh?setInterval(()=>{if(!document.hidden&&!closed)void refresh()},60000*(Number(design.radarRefresh)||5)):null;
  const cleanup=()=>{if(closed)return;dialog.removeEventListener("close",cleanup);clearInterval(detachTimer);clearTimeout(seekTimer);closed=true;stop();clearInterval(refreshTimer);generation++;cache.clear();lightningCache=null;image.removeAttribute("src")};
  const detachTimer=setInterval(()=>{if(!dialog.isConnected||!dialog.open||!root.isConnected)cleanup()},5000);
  dialog.addEventListener("close",cleanup,{once:true});
  void refresh();
  return cleanup;
}

