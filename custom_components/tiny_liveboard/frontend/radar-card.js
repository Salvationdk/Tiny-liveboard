import {el} from "./wall-utils.js?v=0.1.79";

const ns="http://www.w3.org/2000/svg";
const scanId=/^dk\.com\.\d{12}\.500_max\.h5$/;
const interval=300000;
const staleAge=1200000;
const maxAge=7200000;
function svg(tag,attrs){
  const node=document.createElementNS(ns,tag);
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,String(value));
  return node;
}

export function mountRadarCard(root){
  const map=svg("svg",{role:"img","aria-label":"DMI nedbørsradar",preserveAspectRatio:"xMidYMid meet"});
  const frameBox=el("div","","tl-radar-card-frame");frameBox.append(map);
  const status=el("small","Henter DMI-radar…","tl-radar-card-status");
  status.setAttribute("role","status");
  root.classList.add("tl-radar-card");
  root.replaceChildren(frameBox,status);
  let live=true,key,connection,account,turn=0,next=0,pending=false,stamp=0;
  const clear=message=>{
    map.replaceChildren();map.style.visibility="hidden";frameBox.dataset.image="false";
    status.textContent=message;status.dataset.state="notice";stamp=0;
  };
  clear("Henter DMI-radar…");
  function reset(){
    turn++;next=0;pending=false;
    clear("Henter DMI-radar…");
  }
  async function update(hass,profile,zone,active){
    if(!live)return;
    const owner=hass?.user?.id;
    const transport=hass?.connection;
    if(key!==profile||connection!==transport||account!==owner){
      key=profile;connection=transport;account=owner;reset();
    }
    if(!active||transport?.connected===false||!owner||typeof hass.callWS!=="function"){
      if(next||pending||stamp)reset();
      clear(active?"DMI-radar er utilgængelig.":"");
      return;
    }
    if(document.hidden)return;
    const now=Date.now();
    if(stamp&&now-stamp>maxAge)clear("Ingen aktuelle radarbilleder.");
    if(pending||now<next)return;
    const token=++turn;
    const api=(type,data={})=>hass.callWS({type:"tiny_liveboard/radar_"+type,profile,...data});
    const valid=()=>live&&token===turn&&root.isConnected&&transport?.connected!==false;
    pending=true;
    try{
      const data=await api("frames");
      if(!valid())return;
      const frame=(Array.isArray(data?.frames)?data.frames:[]).filter(f=>{
        const age=now-Date.parse(f?.datetime);
        return scanId.test(f?.id||"")&&age>=-60000&&age<=maxAge;
      }).sort((a,b)=>Date.parse(b.datetime)-Date.parse(a.datetime))[0];
      if(!frame){clear("Ingen aktuelle radarbilleder.");return;}
      const image=await api("image",{scan:frame.id});
      if(!valid())return;
      if(image?.id!==frame.id||typeof image.png!=="string"||!image.png.startsWith("iVBORw0KGgo"))throw Error("Invalid radar image");
      const {width,height,outlines}=image.metadata||{};
      if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>8192||height>8192)
        throw Error("Invalid radar dimensions");
      const raster=svg("image",{width,height});
      raster.setAttribute("href","data:image/png;base64,"+image.png);
      raster.addEventListener("error",()=>{if(valid())clear("Radarbilledet kunne ikke vises.")},{once:true});
      const coast=(Array.isArray(outlines)?outlines:[]).map(line=>{
        if(!Array.isArray(line))return null;
        const points=line.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
        return points.length>1?svg("polyline",{points:points.map(p=>[p[0]*width,p[1]*height].join(",")).join(" "),
          fill:"none",stroke:"#b3d2e7","stroke-width":1,"vector-effect":"non-scaling-stroke"}):null;
      }).filter(Boolean);
      map.setAttribute("viewBox","0 0 "+width+" "+height);
      map.replaceChildren(raster,...coast);
      map.style.visibility="";frameBox.dataset.image="true";
      stamp=Date.parse(frame.datetime);
      const time=new Date(stamp).toLocaleTimeString("da-DK",{hour:"2-digit",minute:"2-digit",timeZone:zone});
      const older=frame.stale||now-stamp>staleAge;
      const measured=el("time",time);measured.dateTime=new Date(stamp).toISOString();
      status.replaceChildren(document.createTextNode("DMI · kl. "),measured);
      if(older)status.append(el("span"," · Ældre data"));
      status.dataset.state=older?"stale":"current";
    }catch{if(valid())clear("DMI-radar er utilgængelig.")}
    finally{if(token===turn){pending=false;next=Date.now()+(stamp?interval:60000)}}
  }
  function destroy(){live=false;reset();root.replaceChildren();}
  return {update,destroy};
}

export const radarCardCSS=`
.tl-radar-card{display:grid!important;grid-template-rows:minmax(0,1fr) auto;gap:3px;box-sizing:border-box;padding:4px 8px 7px;min-height:0}
.tl-radar-card-frame{display:grid;grid-template-rows:minmax(0,1fr);min-width:0;min-height:0}
.tl-radar-card-frame[data-image=true]{background:#102438;border:1px solid #347093;border-radius:8px;overflow:hidden;padding:3px}
.tl-radar-card svg{display:block;width:100%;height:100%;min-width:0;min-height:0;box-sizing:border-box}
.tl-radar-card-status{font-size:clamp(9px,1vw,13px);color:var(--tl-muted,#c7d7e4);text-align:center;line-height:1.15;padding:2px 3px}
.tl-radar-card-status time{font-weight:650;font-variant-numeric:tabular-nums}
.tl-radar-card-status[data-state=stale]{color:#ffdc99;background:#503919;border-radius:6px;max-width:100%;overflow-wrap:anywhere}
`;
