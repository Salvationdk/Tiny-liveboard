import {mountSurveillance} from "./surveillance-view.js?v=0.1.78";
import {rewindHistory} from "./rewind.js?v=0.1.78";

export const surveillanceCSS=`
.stage.surveillance-active>.ha-widget,.surveillance-active .wall-camera-toolbar,
.surveillance-active .camera-display-name,.surveillance-active .wall-camera-inset-swap,
.surveillance-active .capture-tools,.surveillance-active .camera-restart,
.surveillance-active .camera-diag{display:none!important}
.board.reviewing~.tools{display:none!important}
.stage.surveillance-active>.camera{pointer-events:none;transition:none!important;box-sizing:border-box}
.surveillance-host{position:absolute;inset:0;pointer-events:none;z-index:39}
.stage .surveillance-player[open]{position:absolute;margin:0;padding:0;border:none;overflow:hidden;
  max-width:none;max-height:none;z-index:29;background:#020919;color:white;border-radius:12px}
.stage .surveillance-player:not(.playing),.surveillance-player>header,
.surveillance-player>.wall-rewind-timeline,.surveillance-player .wall-rewind-player>:not(video):not(p){display:none}
.surveillance-player .wall-rewind-player{display:block;width:100%;height:100%;margin:0}
.surveillance-player .wall-rewind-player video{width:100%;height:100%;max-height:none}
.surveillance-player p{position:absolute;top:15%;left:5%}
.stage .surveillance-player.clipping[open]{inset:5%!important;width:90%!important;height:90%!important;
  overflow:auto;z-index:41;padding:12px;box-sizing:border-box;border:1px solid #62cefc}
.surveillance-player.clipping>header,.surveillance-player.clipping>.wall-rewind-timeline{display:block}
.surveillance-player.clipping .wall-rewind-player{height:40%}
`;

export function canReview(board,slot){
  const cfg=board.cfg,user=board._hass?.user;
  return !!user&&board.isConnected&&!!board.wallLayout&&board.mode==="c"+slot&&
    !board.previewMode&&!board.studioRequested&&!board.shadowRoot.querySelector(".editor")&&
    board._hass.connection?.connected!==false&&board.mainVisible(board.mode)&&
    cfg.elementSettings?.[board.mode]?.fullscreen!==false&&cfg["rewind"+slot]==="yes"&&
    (user.is_admin===true||!!user.id&&cfg.captureAllowGallery==="yes"&&cfg.captureAllowPlayback==="yes"&&
      String(cfg.captureUsers||"").split(",").some(id=>id.trim()===user.id));
}

export function startSurveillance(board,slot){
  if(board.surveillance||!canReview(board,slot))return;
  clearTimeout(board.returnTimer);
  const root=board.shadowRoot,stage=root.querySelector(".stage");
  const main=root.querySelector("#c"+slot),secondary=root.querySelector("#c"+(1-slot));
  const name=frame=>frame.querySelector(".camera-display-name").textContent;
  const host=document.createElement("div");
  host.className="surveillance-host";
  stage.classList.add("surveillance-active");
  stage.closest(".board").classList.add("reviewing");
  stage.append(host);
  const profile=board.activeProfile,userId=board._hass.user.id;
  const mayClip=board._hass.user.is_admin===true||board.cfg.captureAllowRecord==="yes";
  let stopped=false,archive,player,view,interval,lastBox,failed=false;
  const valid=()=>!stopped&&host.isConnected&&board.activeProfile===profile&&
    board._hass.user?.id===userId&&canReview(board,slot);
  const inset=()=>!secondary.hidden&&secondary.classList.contains("wall-camera-inset");
  const place=(el,r)=>{
    const bounds=host.getBoundingClientRect();
    const sx=host.clientWidth/(bounds.width||1),sy=host.clientHeight/(bounds.height||1);
    Object.assign(el.style,{left:r.x*sx+"px",top:r.y*sy+"px",width:r.width*sx+"px",height:r.height*sy+"px"});
  };
  const layout=(a,b)=>{
    if(stopped)return;
    lastBox=a;place(main,a);
    if(player)place(player.dialog,a);
    if(b&&inset())place(secondary,b);
  };
  function close(restore=true){
    if(stopped)return;
    stopped=true;clearInterval(interval);
    document.removeEventListener("keydown",escape,true);
    board.surveillance=null;stage.closest(".board")?.classList.remove("reviewing");
    player?.destroy();view?.destroy();host.remove();stage.classList.remove("surveillance-active");
    if(restore&&board.isConnected)board.layout();
  }
  function escape(event){
    if(event.key!=="Escape")return;
    event.stopPropagation();
    if(player.dialog.classList.contains("clipping"))player.dialog.classList.remove("clipping");
    else close();
  }
  function weatherSummary(){
    const widget=board.cfg.widgets?.find(w=>w.kind==="wall-weather"&&!w.hidden&&!w.removed&&
      /^weather\.[a-z0-9_]+$/.test(w.entity));
    const weather=widget&&board._hass.states?.[widget.entity];
    if(!weather?.state||["unknown","unavailable"].includes(weather.state))return "";
    const a=weather.attributes||{};
    return [Number.isFinite(a.temperature)&&a.temperature_unit?a.temperature+" "+a.temperature_unit:"",
      Number.isFinite(a.wind_speed)&&a.wind_speed_unit?"Vind "+a.wind_speed+" "+a.wind_speed_unit:"",
      Number.isFinite(a.humidity)?"Fugt "+a.humidity+" %":""].filter(Boolean).join(" · ");
  }
  function refresh(){
    if(!valid()){close();return}
    const video=player?.dialog.querySelector("video");
    const playing=player?.dialog.classList.contains("playing");
    const snap=main.querySelector('[data-capture-action="snapshot"]');
    view.update({slot,now:Date.now()/1000,zone:board._hass.config?.time_zone,preview:false,
      name:name(main),secondary:inset()?name(secondary):null,archive,
      live:!playing&&/^LIVE(?: |$)/.test(main.querySelector(".camera-status")?.textContent||""),
      playback:!!playing,
      recording:mayClip&&!!main.querySelector('.capture-tools [data-recording="true"]'),
      summary:failed?"Arkiv utilgængeligt":[archive?.status,weatherSummary()].filter(Boolean).join(" · "),
      position:playing?player.position():null,paused:video?.paused,speed:video?.playbackRate,
      allowed:{seek:!!archive,clip:mayClip&&!!archive?.items?.length,archive:true,
        swap:inset(),live:!!playing,pause:!!video,skip:!!video,speed:!!video,
        snapshot:!playing&&!!snap&&!snap.disabled}});
  }
  const guard=fn=>(...args)=>{if(!valid()){close();return}return fn(...args)};
  const show=stamp=>{
    player.dialog.classList.add("playing");
    player.seek(stamp);
    refresh();
  };
  const video=()=>player.dialog.querySelector("video");
  view=mountSurveillance(host,{
    layout,close:()=>close(),
    swap:guard(()=>{
      if(!inset())return;
      close();board.focus("c"+(1-slot));startSurveillance(board,1-slot);
    }),
    thumbnail:guard(async row=>{
      if(!archive?.items?.includes(row))return;
      const result=await board._hass.callWS({type:"tiny_liveboard/media_gallery",action:"thumbnail",
        kind:row.kind,file:row.file,profile:profile||""});
      return valid()?result?.image:null;
    }),
    seek:guard((row,offset)=>show(row.modified+offset)),
    skip:guard(seconds=>show(player.position()+seconds)),
    speed:guard(rate=>{if(video())video().playbackRate=rate;refresh()}),
    pause:guard(async()=>{const v=video();if(!v)return;if(v.paused)await v.play();else v.pause();refresh()}),
    live:guard(()=>{player.live();refresh()}),
    snapshot:guard(()=>main.querySelector('[data-capture-action="snapshot"]')?.click()),
    archive:guard(()=>{close();return board.mediaGallery(name(main))}),
    clip:guard(()=>{
      if(!mayClip)return;
      if(!video()){
        const row=archive.items[archive.items.length-1];
        if(row)show(row.modified);
      }
      player.dialog.classList.add("clipping");
    })
  });
  board.surveillance={close,refresh};
  player=rewindHistory(board,slot,name(main),mayClip,{
    stage,valid,close:()=>close(),
    archive:data=>{
      if(!valid()){close();return}
      archive=data;failed=!data;refresh();
    }
  });
  if(lastBox)place(player.dialog,lastBox);
  document.addEventListener("keydown",escape,true);
  interval=setInterval(refresh,1000);
  refresh();
}
