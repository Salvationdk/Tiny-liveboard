// The owner supplies authorized rewind responses, actions and existing camera
// surfaces. This view does not fetch files, start streams or move video nodes.
const DAY=86400;
export function rewindWindow(data={}){
  const end=Number.isFinite(data.now)?Math.floor(data.now):0,start=end-DAY;
  const items=(Array.isArray(data.items)?data.items:[]).filter(r=>r?.file&&
    Number.isFinite(r.modified)&&Number.isFinite(r.duration)&&r.duration>0&&
    r.modified+r.duration>start&&r.modified<=end).sort((a,b)=>a.modified-b.modified);
  const at=t=>Number.isFinite(t)&&t>=start&&t<=end?
    items.find(r=>r.modified<=t&&t<r.modified+r.duration):undefined;
  const markers=(Array.isArray(data.markers)?data.markers:[]).filter(m=>at(m?.time)).sort((a,b)=>a.time-b.time);
  return {start,end,items,markers,at};
}

export function neighboringEvent(events,t,step){
  return step>0?events.find(m=>m.time>t):events.slice().reverse().find(m=>m.time<t);
}

const css=`
:host{display:block;width:100%;height:100%;min-height:0;pointer-events:none;color:#f1f8ff;font:clamp(12px,1vw,17px)/1.2 system-ui,sans-serif}
*{box-sizing:border-box}
section{height:100%;display:grid;grid-template-columns:minmax(0,69fr) minmax(0,31fr);grid-template-rows:9% minmax(0,1fr) clamp(144px,23%,210px) clamp(76px,12%,124px);gap:8px;padding:8px}
header,footer,.line,aside,.camera{background:linear-gradient(120deg,#061629,#020c19);border:1px solid #32658d;border-radius:14px;box-shadow:inset 0 0 17px #1e82c126;overflow:hidden;pointer-events:auto}
header,footer,.line{grid-column:1/-1}
header,footer,.row,nav,.tools,.strip,.tabs{display:flex;align-items:center;gap:7px}
header{padding:5px 16px;gap:2vw;white-space:nowrap}
header button{margin-left:auto;flex:none}
header strong{font-size:1.55em}
header time{font-weight:bold;font-size:2em;border-left:1px solid #436888;padding-left:2vw}
header small{display:block;letter-spacing:.18em;color:#56deff}
.extra{margin-left:auto;overflow:hidden;text-overflow:ellipsis}
.camera{position:relative;background:transparent;pointer-events:none;box-shadow:0 0 10px #39c7ff60;border-color:#76ccf7}
.pip{position:absolute;right:1.3%;bottom:3%;width:36%;aspect-ratio:16/9;max-height:48%;border-radius:11px;border:2px solid #80d8ff;box-shadow:0 0 12px #000}
.tag,.record{position:absolute;top:8px;left:8px;padding:7px 12px;background:#02101dec;border:1px solid #357ba3;border-radius:24px;max-width:60%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.record{left:auto;right:9px;color:#ff7277}
.pip .tag{font-size:.88em;pointer-events:auto}
button{color:inherit;background:linear-gradient(#0b243f,#031123);font:inherit;border:1px solid #39678a;border-radius:9px;min-height:36px;padding:5px 10px;cursor:pointer;white-space:nowrap}
button:disabled{opacity:.76;color:#bfd0de;border-color:#264254;cursor:default}
button:focus-visible,input:focus-visible{outline:2px solid #55efff;outline-offset:-2px}
button[aria-pressed=true]{background:linear-gradient(#208cef,#034585);border-color:#85eaff;box-shadow:inset 0 0 9px #41caff}
aside{display:flex;flex-direction:column;padding:6px;min-height:0}
.tabs,.filters{overflow:auto;flex:none}
.tabs button,.filters button{flex:1;padding:4px}
.filters{display:flex;gap:3px;margin:6px 0}
.filters button{font-size:.9em;min-height:30px}
.list{overflow:auto;min-height:0;scrollbar-color:#4099cf #071423}
.entry{display:flex;width:100%;gap:10px;align-items:center;text-align:left;border:0;border-bottom:1px solid #285176;border-radius:0;background:none;min-height:66px;white-space:normal}
.entry small{display:block;color:#a6cde8;margin-top:3px}
.thumb{flex:none;height:clamp(52px,6vh,83px);aspect-ratio:16/9;object-fit:contain;object-position:center;border:1px solid #4686ae;border-radius:7px;background:#0a2133;display:grid;place-items:center}
.line{padding:7px 14px;display:grid;grid-template-rows:auto 1fr auto}
.row{flex-wrap:wrap}
output{color:#8fddff;margin-left:auto}
.track{position:relative;margin:0 9px;min-height:43px;align-self:center}
.hours{display:flex;justify-content:space-between;font-size:1em;font-variant-numeric:tabular-nums;color:#c7e9ff}
.rail{position:absolute;top:57%;width:100%;height:14px;border:1px solid #3694ca;border-radius:8px;overflow:hidden;background:#020919}
.rail i{position:absolute;height:100%;background:#168bd2;min-width:2px}
.rail .event{width:3px;background:#ffbc37;box-shadow:0 0 5px #ffbc37}
.rail .person{background:#ff5346}
input{position:absolute;margin:0;top:57%;transform:translateY(calc(-50% + 7px));width:100%;height:35px;appearance:none;-webkit-appearance:none;background:transparent;cursor:pointer}
input::-webkit-slider-thumb{-webkit-appearance:none;width:7px;height:29px;background:white;border-radius:6px;box-shadow:0 0 9px #00d9ff}
.tools{overflow:auto;padding:3px;justify-content:space-between}
.tools button{min-height:42px;flex:auto;white-space:nowrap;font-size:1.04em;font-weight:600}
.camera>.tag[data-live=true]::before{content:"● ";color:#50fcb5}
.camera>.tag{max-width:calc(100% - 126px)}
.narrow .camera>.tag{max-width:calc(100% - 102px)}
.narrow .record{padding:4px 7px;top:3px;right:3px}
.rail{background:repeating-linear-gradient(90deg,#335570 0 1px,#051424 1px 4.16667%)}
footer{padding:5px 12px}
.strip{overflow:auto;flex:1;min-width:0;height:100%}
.strip button{position:relative;height:90%;padding:0;overflow:hidden;flex:none}
.strip .thumb{height:100%;border:0}
.strip time{position:absolute;bottom:1px;right:2px;background:#020813d9;padding:2px 6px;border-radius:5px}
.narrow{grid-template-columns:minmax(0,1fr);grid-template-rows:50px minmax(146px,30%) 141px minmax(130px,1fr) 78px;padding:4px;gap:4px;font-size:12px;overflow:auto;pointer-events:auto}
.narrow header{padding:4px 8px}
.narrow header button{margin-left:auto;flex:none}
header strong{font-size:1.2em}
.narrow header time{font-size:1.4em}
.narrow .line{grid-row:3;padding:4px 8px}
.narrow .row{gap:2px}
.narrow aside{grid-row:4}
.narrow .extra,.narrow .date,.narrow .period{display:none}
.narrow .tag{padding:4px;top:3px;left:3px;max-width:89%}
.narrow footer{padding:3px}
.narrow .pip{width:38%}
.narrow .tools button{min-height:41px}
[hidden]{display:none!important}
`;

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function thumb(row){
  // Only accept inline thumbnails supplied by the existing media handler.
  if(!/^data:image\/(jpeg|webp|png);base64,/i.test(row.image||""))return node("span","▷","thumb");
  const img=node("img",null,"thumb");
  img.alt="";img.loading="lazy";img.onerror=()=>img.replaceWith(node("span","▷","thumb"));
  img.src=row.image;
  return img;
}
export function mountSurveillance(host,actions={}){
  const shell=node("div"),root=shell.attachShadow({mode:"open"});
  root.innerHTML=`<style>${css}</style><section>
    <header><div><strong>Tiny LiveBoard</strong><small>OVERVÅGNING</small></div><time></time><span class="date"></span><span class="extra"></span></header>
    <div class="camera"><span class="tag"></span><span class="record">● Optager</span><div class="pip"><button class="tag" type="button"></button></div></div>
    <aside><div class="tabs"></div><div class="filters"></div><div class="list"></div></aside>
    <div class="line"><div class="row"><b>24-timers tidslinje</b><span class="period"></span><output aria-live="polite"></output></div>
    <div class="track"><div class="hours"></div><div class="rail"></div><input type="range" step="1" aria-label="Tidspunkt i optagelser"></div>
    <nav class="tools" aria-label="Afspilning"></nav></div>
    <footer><b>Arkiv <small></small></b><div class="strip"></div></footer>
  </section>`;
  host.append(shell);
  const q=s=>root.querySelector(s),section=q("section"),range=q("input"),status=q("output");
  if(actions.close){
    const exit=button("× Luk",actions.close);
    exit.setAttribute("aria-label","Luk overvågning");
    q("header").append(exit);
  }
  let state={},model=rewindWindow(),tab="Hændelser",filter="Alle",drag=false,closed=false,signature;
  let clock,date,toolKey;
  const stamp=t=>clock.format(t*1000).replace(".",":");
  const allowed=k=>!closed&&state.preview===false&&state.allowed?.[k]===true&&typeof actions[k]==="function";
  async function run(key,...args){
    if(!allowed(key))return;
    status.textContent="";
    try{await actions[key](...args)}catch{status.textContent="Handlingen mislykkedes"}
  }
  function button(label,fn,enabled=true,selected){
    const b=node("button",label);
    b.type="button";b.disabled=!enabled;b.onclick=fn;
    if(selected!==undefined)b.setAttribute("aria-pressed",String(selected));
    return b;
  }
  function seek(t){
    const item=model.at(t);
    if(!item){status.textContent="Ingen optagelse her";return}
    void run("seek",item,t-item.modified);
  }
  range.oninput=()=>{drag=true;status.textContent=stamp(+range.value)};
  range.onchange=()=>{drag=false;seek(+range.value)};
  range.onblur=range.onpointercancel=()=>{drag=false};
  const events=()=>model.markers.filter(m=>filter==="Alle"||(filter==="Person"?m.person===true:m.person!==true));
  // Only ask for visible thumbnails, serially, through the authorized host.
  const pending=new Map(),cache=new Map();
  let loading=false;
  async function drain(){
    if(loading)return;
    loading=true;
    try{
      while(!closed&&pending.size){
        const [target,row]=pending.entries().next().value;
        pending.delete(target);
        if(!target.isConnected||!allowed("seek"))continue;
        const key=row.kind+"/"+row.file;
        if(!cache.has(key)){
          try{
            const image=await actions.thumbnail(row);
            if(closed||!target.isConnected||!allowed("seek"))continue;
            if(cache.size>=24)cache.delete(cache.keys().next().value);
            cache.set(key,image);
          }catch{continue}
        }
        const image=cache.get(key);
        if(image&&target.isConnected)target.replaceWith(thumb({image}));
      }
    }finally{loading=false}
  }
  const previews=actions.thumbnail&&typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)pending.set(entry.target,entry.target.sourceRow);
      else pending.delete(entry.target);
    }
    void drain();
  }):null;
  function preview(row){
    const target=thumb(row);
    if(previews&&row?.file&&!row.image){
      target.sourceRow=row;previews.observe(target);
    }
    return target;
  }
  function panel(){
    const choices=["Hændelser","Optagelser","Arkiv"];
    q(".tabs").replaceChildren(...choices.map(label=>button(label,()=>{
      tab=label;panel();tools();
    },true,tab===label)));
    q(".filters").hidden=tab!=="Hændelser";
    q(".filters").replaceChildren(...["Alle","Person","Bevægelse"].map(label=>button(label,()=>{
      filter=label;panel();tools();
    },true,filter===label)));
    const list=q(".list");
    for(const el of list.querySelectorAll(".thumb")){
      previews?.unobserve(el);pending.delete(el);
    }
    const rows=tab==="Hændelser"?events():tab==="Arkiv"?[]:model.items;
    const entries=rows.slice().reverse().map(row=>{
      const event=tab==="Hændelser",t=event?row.time:Math.max(row.modified,model.start);
      const b=button("",()=>seek(t),allowed("seek"));
      b.className="entry";
      const label=node("div",stamp(t)+" · "+date.format(t*1000));
      label.append(node("small",event?(row.person===true?"Person registreret":"Bevægelse"):Math.round(row.duration)+" sek."));
      label.append(node("small",state.name));
      b.append(preview(event?model.at(t):row),label);
      return b;
    });
    if(tab==="Arkiv"){
      list.replaceChildren(button("Åbn mediearkiv",()=>run("archive"),allowed("archive")));
    }else list.replaceChildren(...(entries.length?entries:[node("p",tab==="Hændelser"?"Ingen afspillelige hændelser":"Ingen tilgængelige optagelser")]));
  }
  function tools(){
    const controls=q(".tools"),t=Number.isFinite(state.position)?state.position:model.end;
    const selected=events();
    const previous=neighboringEvent(selected,t,-1),next=neighboringEvent(selected,t,1);
    const key=JSON.stringify([state.paused,state.speed,previous?.time,next?.time,state.allowed,state.preview]);
    if(toolKey===key)return;
    toolKey=key;
    const jump=(dir,label)=>{
      const m=dir<0?previous:next;
      return button(label,()=>seek(m.time),!!m&&allowed("seek"));
    };
    const cmd=(key,label,...args)=>button(label,()=>run(key,...args),allowed(key));
    controls.replaceChildren(jump(-1,"‹ Forrige"),cmd("skip","−10 s",-10),
      cmd("pause",state.paused?"▶ Afspil":"Ⅱ Pause"),cmd("skip","+10 s",10),jump(1,"Næste ›"),
      ...[.5,1,2,4].map(v=>button(v+"×",()=>run("speed",v),allowed("speed"),state.speed===v)),
      cmd("snapshot","Snapshot"),cmd("clip","Gem klip"),cmd("live","Live"));
  }
  function timeline(){
    const {start,end,items,markers}=model;
    q(".period").textContent=date.format(start*1000)+" "+stamp(start)+" – "+date.format(end*1000)+" "+stamp(end);
    const count=section.classList.contains("narrow")?6:12;
    q(".hours").replaceChildren(...Array.from({length:count+1},(_,i)=>node("span",stamp(start+DAY*i/count))));
    const rail=q(".rail");
    rail.replaceChildren();
    function mark(t,width,cls){
      const bar=node("i",null,cls);
      bar.style.left=(t-start)*100/DAY+"%";bar.style.width=width;
      rail.append(bar);
    }
    for(const row of items){
      const from=Math.max(start,row.modified),to=Math.min(end,row.modified+row.duration);
      mark(from,(to-from)*100/DAY+"%","coverage");
    }
    for(const m of markers)mark(m.time,"3px",m.person===true?"person":"event");
    range.min=start;range.max=end;
    range.disabled=!items.length||!allowed("seek");
    const strip=q(".strip");
    q("footer small").textContent="("+items.length+")";
    for(const el of strip.querySelectorAll(".thumb")){previews?.unobserve(el);pending.delete(el)}
    strip.replaceChildren(...items.slice().reverse().map(row=>{
      const t=Math.max(start,row.modified);
      const b=button("",()=>seek(t),allowed("seek"));
      b.append(preview(row),node("time",stamp(t)));
      return b;
    }));
  }
  function geometry(){
    const outer=host.getBoundingClientRect();
    const rect=sel=>{
      const r=q(sel).getBoundingClientRect();
      return {x:r.left-outer.left,y:r.top-outer.top,width:r.width,height:r.height};
    };
    actions.layout?.(rect(".camera"),q(".pip").hidden?null:rect(".pip"));
  }
  function resize(){
    if(closed)return;
    const narrow=host.clientWidth<850;
    if(section.classList.contains("narrow")!==narrow){
      section.classList.toggle("narrow",narrow);
      if(clock)timeline();
    }
    geometry();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  section.onscroll=geometry;
  function update(next){
    if(closed)return;
    const archiveChanged=state.archive!==next.archive;
    const changed=state.slot!==next.slot;
    state=next;
    if(changed){filter="Alle";tab="Hændelser";drag=false;status.textContent=""}
    const zone=next.zone||"UTC";
    const key=JSON.stringify([next.slot,next.name,next.preview,next.allowed,zone]);
    if(archiveChanged||key!==signature){
      previews?.disconnect();pending.clear();cache.clear();
      signature=key;toolKey=null;drag=false;status.textContent="";
      clock=new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit",timeZone:zone});
      date=new Intl.DateTimeFormat("da-DK",{day:"numeric",month:"short",timeZone:zone});
      model=rewindWindow(next.allowed?.seek===true&&next.archive?next.archive:{now:next.now});
      panel();timeline();
    }
    q("header time").textContent=stamp(next.now)+":"+String(Math.floor(next.now)%60).padStart(2,"0");
    q(".date").textContent=date.format(next.now*1000);
    q(".extra").textContent=next.summary||"";
    q(".camera>.tag").dataset.live=String(next.live===true);
    q(".camera>.tag").textContent=[next.name,next.playback?"Afspilning":next.live?"Live":"Afventer signal"].filter(Boolean).join(" · ");
    q(".record").hidden=next.recording!==true;
    q(".pip").hidden=!next.secondary;
    q(".pip button").textContent=next.secondary||"";
    q(".pip button").disabled=!allowed("swap");
    q(".pip button").onclick=()=>run("swap");
    if(!drag)range.value=Number.isFinite(next.position)?next.position:model.end;
    range.setAttribute("aria-valuetext",stamp(+range.value));
    tools();resize();
  }
  return {update,destroy(){closed=true;previews?.disconnect();pending.clear();cache.clear();observer.disconnect();shell.remove()}};
}
