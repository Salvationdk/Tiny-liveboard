// Home Assistant MediaPlayerEntityFeature flags. Commands always target one visible entity.
const PAUSE=1, VOLUME_SET=4, VOLUME_STEP=1024, SELECT_SOURCE=2048, PLAY=16384;
const labels=new Map(Object.entries({
  playing:"Afspiller nu",paused:"På pause",buffering:"Indlæser",idle:"Klar",on:"Tændt",
  off:"Slukket",standby:"Standby",unavailable:"Offline",unknown:"Ukendt status"
}));
const text=value=>typeof value==="string"?value.trim():"";
const playerId=id=>typeof id==="string"&&/^media_player\.[a-z0-9_]+$/.test(id);

// Use HA-local artwork only. Never fetch credentials or contact a media server directly.
function artwork(value){
  const path=text(value);
  return /^\/(?![\/\\])/.test(path)&&!/[\u0000-\u001f\\]/.test(path)?path:"";
}

export function mediaPlayer(hass,id){
  const entity=hass?.states?.[id];
  if(!playerId(id)||!entity||entity.entity_id && entity.entity_id!==id)return null;
  const a=entity.attributes||{}, state=entity.state;
  const available=["playing","paused","idle","on","buffering"].includes(state);
  const flags=available&&Number.isSafeInteger(a.supported_features)&&a.supported_features>=0?a.supported_features:0;
  const volume=available&&Number.isFinite(a.volume_level)&&a.volume_level>=0&&a.volume_level<=1?
    Math.round(a.volume_level*100):null;
  const sources=(flags&SELECT_SOURCE) && Array.isArray(a.source_list)?
    [...new Set(a.source_list.filter(name=>text(name)))]:[];
  return {id,name:text(a.friendly_name)||id,status:labels.get(state)||"Ukendt status",available,
    title:available?text(a.media_title):"",artist:available?text(a.media_artist):"",
    cover:available?artwork(a.entity_picture_local)||artwork(a.entity_picture):"",
    source:available?text(a.source):"",sources,volume,
    play:!!(flags&PLAY)&&["paused","idle","on"].includes(state),
    pause:!!(flags&PAUSE)&&["playing","buffering"].includes(state),
    setVolume:!!(flags&VOLUME_SET)&&volume!==null,stepVolume:!!(flags&VOLUME_STEP)};
}

export function mediaPlayers(hass){
  return Object.keys(hass?.states||{}).filter(playerId).map(id=>mediaPlayer(hass,id)).filter(Boolean)
    .sort((a,b)=>a.name.localeCompare(b.name,"da")||a.id.localeCompare(b.id));
}

export async function mediaAction(hass,id,action,value){
  const player=mediaPlayer(hass,id);
  if(!player?.available||hass.connection?.connected===false)throw Error("unavailable");
  const data={entity_id:id};
  switch(action){
    case "media_play": if(!player.play)throw Error("unsupported"); break;
    case "media_pause": if(!player.pause)throw Error("unsupported"); break;
    case "volume_set":
      if(!player.setVolume||!Number.isInteger(value)||value<0||value>100)throw Error("unsupported");
      data.volume_level=value/100;
      break;
    case "volume_up": case "volume_down":
      if(!player.stepVolume)throw Error("unsupported");
      break;
    case "select_source":
      if(!player.sources.includes(value))throw Error("unsupported");
      data.source=value;
      break;
    default: throw Error("unsupported");
  }
  await hass.callService("media_player",action,data);
}

const css=`
dialog.tl-media[open]{display:flex;flex-direction:column;position:fixed;inset:0;margin:0;
  box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;max-inline-size:none;max-block-size:none;overflow:auto;
  border:none;padding:clamp(12px,3vw,40px);gap:20px;background:var(--tl-bg,#101722);
  color:var(--tl-text,#f4f8ff);text-align:left;font:16px/1.35 system-ui,sans-serif;overscroll-behavior:contain}
.tl-media [hidden]{display:none!important}
.tl-media :is(h2,h3,p){margin:0;overflow-wrap:anywhere}
.tl-media h2{font-size:clamp(20px,3vw,32px)}
.tl-media h3{font-size:clamp(22px,4vw,48px);line-height:1.15}
.tl-media .mc-head,.tl-media .mc-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.tl-media .mc-head{justify-content:space-between}
.tl-media .mc-layout{width:100%;max-width:1080px;margin:auto;display:grid;align-items:center;
  gap:clamp(14px,4vw,50px);grid-template-columns: minmax(0,2fr) minmax(0,3fr)}
.tl-media .mc-art{aspect-ratio:1;display:grid;place-items:center;overflow:hidden;border-radius:20px;
  background:linear-gradient(135deg,#243851,#142338);color:#c3dfef;font-size:16px;text-align:center}
.tl-media .mc-art span::before{content:"♫";display:block;font-size:clamp(50px,10vw,110px);line-height:1.2;color:#85cbed;margin-bottom:8px}
.tl-media .mc-art img{width:100%;height:100%;object-fit:contain;min-height:0}
.tl-media .mc-main{display:grid;gap:14px;min-width:0;grid-template-columns:minmax(0,1fr)}
.tl-media .mc-main label{display:grid;gap:5px;font-weight:600;min-width:0}
.tl-media :is(button,input,select){min-height:46px;min-width:46px;max-width:100%;box-sizing:border-box;
  font:inherit;accent-color:var(--tl-accent,#7dd3fc)}
.tl-media :is(button,select){padding:8px 14px;border:1px solid #7990a5;border-radius:10px;
  background:#1b3045;color:#f4f8ff;cursor:pointer}
.tl-media button:disabled{opacity:.55;cursor:default}
.tl-media :focus-visible{outline:3px solid var(--tl-accent,#7dd3fc);outline-offset:3px}
.tl-media .mc-play{background:#a7e4ff;color:#09213a;font-weight:700}
.tl-media .mc-main :is(p,h3):empty{display:none}
.tl-media .mc-status{font-size:1em;font-weight:600;color:var(--tl-accent,#a7e4ff)}
.tl-media .mc-play{min-width:110px}
.tl-media .mc-actions select{flex:1;min-width:100px}
.tl-media output{min-height:1.4em;overflow-wrap:anywhere}
@media(max-width:640px){.tl-media .mc-layout{grid-template-columns:minmax(0,1fr)}
.tl-media .mc-art{width:min(52vw,25vh);justify-self:center}}
@media(max-height:460px){.tl-media .mc-art{display:none}.tl-media .mc-layout{grid-template-columns:minmax(0,1fr)}}
`;

export function mediaCenter(getHass,doc=document,widgetActions){
  const el=(tag,content="",cls="")=>{
    const node=doc.createElement(tag);
    node.textContent=content;
    node.className=cls;
    return node;
  };
  const button=(name,action)=>{
    const node=el("button",name);
    node.type="button";node.onclick=action;
    return node;
  };
  const dialog=el("dialog","","tl-media"),head=el("div","","mc-head");
  dialog.setAttribute("aria-label","Mediecenter");
  const back=button("← Tilbage",()=>dialog.close());
  head.append(back,el("h2","Mediecenter"));
  const body=el("div","","mc-layout"),art=el("div","","mc-art"),main=el("div","","mc-main");
  const player=el("select"),label=el("label","Afspiller"),state=el("p","","mc-status");
  player.setAttribute("aria-label","Afspiller");
  label.append(player);
  const title=el("h3"),artist=el("p"),sourceName=el("p"),notice=el("output");
  notice.setAttribute("role","status");
  const controls=el("div","","mc-actions");
  const play=button("Afspil",()=>send("media_play")),pause=button("Pause",()=>send("media_pause"));
  play.className=pause.className="mc-play";
  const quieter=button("−",()=>send("volume_down")),louder=button("+",()=>send("volume_up"));
  quieter.setAttribute("aria-label","Skru ned");louder.setAttribute("aria-label","Skru op");
  controls.append(play,pause,quieter,louder);
  const level=el("input"),levelLabel=el("label"),percent=el("span");
  level.type="range";level.min="0";level.max="100";level.setAttribute("aria-label","Lydstyrke");
  level.oninput=()=>{percent.textContent="Lydstyrke · "+level.value+" %";};
  level.onchange=()=>send("volume_set",Number(level.value));
  levelLabel.append(percent,level);
  const sources=el("div","","mc-actions"),source=el("select");
  source.setAttribute("aria-label","Kilde");
  const choose=button("Vælg kilde",()=>send("select_source",source.value));
  sources.append(source,choose);
  const widget=widgetActions&&button("Tilføj afspiller som kort i udkast",()=>{
    if(closed||busy||!widgetActions.canAddWidget()||getHass()?.connection?.connected===false||
        !mediaPlayer(getHass(),selected)?.available){
      notice.textContent="Afspilleren kan ikke tilføjes nu.";refresh();return;
    }
    if(widgetActions.addWidget(selected))dialog.close();
    else{notice.textContent="Kortet kunne ikke tilføjes.";refresh();}
  });
  main.append(label,state,title,artist,controls,levelLabel,sourceName,sources);
  if(widget)main.append(widget);
  main.append(notice);
  body.append(art,main);
  dialog.append(el("style",css),head,body);

  let selected="",lastList,lastState,lastCover,busy=false,closed=false;
  function paintCover(url){
    if(lastCover===url)return;
    lastCover=url;
    const fallback=()=>art.replaceChildren(el("span","Intet cover"));
    if(!url){fallback();return;}
    const image=el("img");
    image.alt="";image.referrerPolicy="no-referrer";
    image.onerror=()=>{if(image.parentNode===art)fallback();};
    art.replaceChildren(image);
    image.src=url;
  }
  function refresh(){
    if(closed)return;
    const hass=getHass(),rows=mediaPlayers(hass);
    const list=JSON.stringify(rows.map(row=>[row.id,row.name]));
    if(lastList!==list){
      if(lastList===undefined)selected=rows.find(p=>p.available)?.id||rows[0]?.id||"";
      if(!rows.some(p=>p.id===selected)){selected="";notice.textContent="";}
      const option=(name,id)=>Object.assign(el("option",name),{value:id});
      player.replaceChildren(option("Vælg afspiller",""),...rows.map(row=>option(row.name,row.id)));
      player.value=selected;
      lastList=list;
    }
    const p=rows.find(row=>row.id===selected);
    const connected=hass?.connection?.connected!==false;
    const canAdd=widget&&widgetActions.canAddWidget();
    const key=JSON.stringify([p,busy,connected,rows.length,canAdd]);
    if(key===lastState)return;
    lastState=key;
    label.hidden=!rows.length;
    state.textContent=!connected?"Forbindelsen til Home Assistant er afbrudt.":p?.status||
      (rows.length?"Vælg en afspiller.":"Ingen tilgængelige medieafspillere.");
    title.textContent=p?.title||"";
    artist.textContent=p?.artist||"";
    sourceName.textContent=p?.source?"Kilde · "+p.source:"";
    paintCover(p?.cover||"");
    play.hidden=!p?.play;pause.hidden=!p?.pause;
    quieter.hidden=louder.hidden=!p?.stepVolume;
    controls.hidden=!p?.play&&!p?.pause&&!p?.stepVolume;
    levelLabel.hidden=p?.volume==null;
    level.hidden=!p?.setVolume;
    level.value=String(p?.volume??0);level.oninput();
    sources.hidden=!p?.sources.length;
    const items=p?.sources||[];
    const sourceKey=JSON.stringify([selected,items,p?.source]);
    if(sourceKey!==source.dataset.key){
      source.dataset.key=sourceKey;
      source.replaceChildren(...items.map(name=>Object.assign(el("option",name),{value:name})));
      if(items.length&&!items.includes(p?.source)){
        source.prepend(Object.assign(el("option","Vælg en kilde"),{value:"",disabled:true}));
      }
      source.value=items.includes(p?.source)?p.source:"";
    }
    for(const action of [play,pause,quieter,louder,level,source,choose])action.disabled=busy||!connected;
    choose.disabled=busy||!connected||!source.value||source.value===p?.source;
    if(widget)widget.disabled=!canAdd||busy||!connected||!p?.available;
    source.onchange=()=>{choose.disabled=busy||!connected||!source.value||source.value===p?.source;};
  }
  async function send(action,value){
    if(busy||closed||!dialog.open||!dialog.isConnected||!selected)return;
    const id=selected;
    busy=true;notice.textContent="Sender…";refresh();
    try{
      await mediaAction(getHass(),id,action,value);
      if(!closed&&selected===id)notice.textContent="Sendt til Home Assistant.";
    }catch{
      if(!closed&&selected===id)notice.textContent="Handlingen kunne ikke udføres. Kontrollér adgang og forbindelse.";
    }finally{busy=false;refresh();}
  }
  player.onchange=()=>{selected=player.value;notice.textContent="";refresh();};
  dialog.addEventListener("keydown",event=>{
    if(["Escape","BrowserBack","GoBack"].includes(event.key)){
      event.preventDefault();event.stopPropagation();dialog.close();
    }
  });
  dialog.addEventListener("close",()=>{closed=true;},{once:true});
  refresh();
  return {dialog,refresh};
}
