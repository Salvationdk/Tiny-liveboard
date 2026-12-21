import {weatherEntity as selectWeatherEntity} from "./weather-data.js?v=0.1.81";
import {dayKey,weekNumber} from "./wall-utils.js?v=0.1.81";
import {paintTimeProfiles,timeProfileCSS} from "./time-profile-card.js?v=0.1.81";
import {canReview,startSurveillance,surveillanceCSS} from "./surveillance-panel.js?v=0.1.81";
import {mountRadarCard,radarCardCSS} from "./radar-card.js?v=0.1.81";
import {mountMorningNews,mountMorningControls,quickAction} from "./morning-cards.js?v=0.1.81";
import {googleCalendarSettings,googleScreenReader} from "./google-calendar-screen.js?v=0.1.81";
import {mountFrame,frameCSS} from "./photo-frame.js?v=0.1.81";
import {mediaCenter} from "./media-center.js?v=0.1.81";
import {deviceTimePlanUpdate,quickDeviceTimePlan} from "./device-time-plan.js?v=0.1.81";
import {controlCenterStudio} from "./control-center-studio.js?v=0.1.81";
import {controlCenterModel} from "./control-center-model.js?v=0.1.81";
import {controlCenterView,screenLayoutSketch} from "./control-center-view.js?v=0.1.81";
import {fitBoardCameras,nightFilter,resolveProfile,scheduledProfile,boardReadModel,devicePlanKey,selectBoardProfile,liveboardId,liveboardTitle,defaultBoardBoxes,fitCameraStack,cameraInsetBox,overviewCameraInset,scaleWidget,withLayoutDefaults,boardScale} from "./board-layout.js?v=0.1.81";
export {resolveProfile,scheduledProfile,defaultBoardBoxes,fitCameraStack,cameraInsetBox,scaleWidget,withLayoutDefaults,boardScale};
import {refreshCameraStandby} from "./camera-standby.js?v=0.1.81";
import {refreshWidgetClock,refreshNewsClock,morningClockCSS} from "./clocks.js?v=0.1.81";
import {clipControls, rewindHistory} from "./rewind.js?v=0.1.81";
import {wallCSS, WALL_KINDS, openWallView, paintWallStatus, paintWallTile, wallArea, wallPreset} from "./wall.js?v=0.1.81";
import {shareDialog} from "./share.js?v=0.1.81";
import {cameraResult, debugEvent, diagnosticsEnabled, diagnosticsPanel, errorKind, installDebugPanel, recordNews} from "./diagnostics.js?v=0.1.81";
import {DisplayConnection, RemoteEdit, deviceId, deviceMetrics, frontendVersion} from "./remote.js?v=0.1.81&ui=20261221-01";
import {screenSelftest} from "./selftest.js?v=0.1.81&ui=20261221-01";
import {cloneConfig} from "./compat.js?v=0.1.81";
import {applyTheme,themeCSS,themeControls} from "./themes.js?v=0.1.81";
import {CameraEngine, activeVideo, frameMonitor, streamURL, discoverStreams} from "./camera.js?v=0.1.81";
import {applyElementDesign, componentNames, designEditor, details, elementVisible, localSlot, scheduleEditor as elementScheduleEditor} from "./layout.js?v=0.1.81";
import {rotationStudio} from "./rotation-studio.js?v=0.1.81";
import {eventStudio} from "./event-studio.js?v=0.1.81";
import {createRotationClock,visiblePanelProfile} from "./rotation-client.js?v=0.1.81";
import {createPanelEventClient} from "./event-client.js?v=0.1.81";
import {boardSwitchControls,boardSwitchCSS,manualBoardChoices} from "./board-switch.js?v=0.1.81";
import {timeSwitchCSS,timeSwitchEditor,scheduleUpdate} from "./timeswitch.js?v=0.1.81";
import {templatePicker,templatePickerCSS} from "./template-picker.js?v=0.1.81";
import {studioCSS,studioShortcuts,studioWorkspace,studioStep,studioPlacement} from "./studio.js?v=0.1.81";
import {appendOptions,buildCard,existingCards,entityPicker,widgetConfigured,widgetInputs,widgetKinds} from "./widgets.js?v=0.1.81";
const EMPTY_NEWS=[];
const hasOwn=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
class TinyLiveboard extends HTMLElement {
get debugSurface(){return this.previewMode?"preview":this.studioRequested||this.shadowRoot?.querySelector(".editor")?"studio":"dashboard"}
debug(event,result,metrics){debugEvent(this.debugSurface,event,result,metrics)}
openRemoteDiagnostics(){
  const board=this.shadowRoot?.querySelector(".board");
  if(!board||!this.isConnected)return false;
  installDebugPanel(board,frontendVersion,()=>this.watchCameraDiagnostics(),true);
  return true;
}
watchCameraDiagnostics(){
  this.debugCameraObserver?.disconnect();
  if(!diagnosticsEnabled()||this.previewMode||this.studioRequested)return;
  this.debugCameraObserver=new MutationObserver(changes=>{
    for(const node of new Set(changes.map(change=>change.target))){
      if(!diagnosticsEnabled())break;
      const result=cameraResult(node.textContent);
      if(!result||node.debugResult===result)continue;
      node.debugResult=result;
      this.debug("camera",result,{slot:Number(node.parentElement.id.slice(1))+1});
    }
  });
  for(const node of this.shadowRoot.querySelectorAll(".camera-status")){
    node.debugResult=cameraResult(node.textContent);
    if(node.debugResult)this.debug("camera",node.debugResult,{slot:Number(node.parentElement.id.slice(1))+1});
    this.debugCameraObserver.observe(node,{childList:true});
  }
}

get studioRequested(){
  return this.panelView&&this._hass?.user?.is_admin===true&&(
    location.pathname.replace(/\/$/,"")==="/tiny-liveboard-studio"||
    new URLSearchParams(location.search).get("studio")==="1"
  );
}
get automaticProfileName(){return this.automaticBoardSelection.profile}
get automaticBoardSelection(){
  if(this.studioRequested)return {profile:"",boardId:"",source:"default"};
  const params=new URLSearchParams(location.search);
  const base=this.baseConfig;
  if(!this.boardModel||this.boardModelBase!==base){
    this.boardModel=boardReadModel(base);
    this.boardModelBase=base;
  }
  return selectBoardProfile(this.boardModel,{
    override:this.profileOverride,profile:params.get("profile"),board:params.get("board"),
    screen:params.get("screen"),device:this.panelView&&!this.previewMode?this.registeredDeviceId:"",
    auto:!this.previewMode&&params.get("auto_profile")==="1",
    width:this.clientWidth||window.innerWidth,height:this.clientHeight||window.innerHeight,
    zone:this._hass?.config?.time_zone||"UTC",
  });
}
// Derive event rules only from this device's filtered configuration and its HA snapshot.
observeBoardEvents(){
  const connection=this.displayConnection;
  const device=this.registeredDeviceId;
  const params=new URLSearchParams(location.search);
  const plans=this.baseConfig?.event_rules;
  const rules=device&&plans&&hasOwn(plans,device)?plans[device]:null;
  if(!this.eventClient&&!rules?.length)return;
  this.eventClient??=createPanelEventClient();
  void this.automaticBoardSelection; // Refresh the authorized board model first.
  this.eventClient.ingest({states:this._hass?.states,rules,model:this.boardModel,
    device,generation:connection?.generation,now:performance.now(),
    paused:!this.ready||!this.panelView||this.previewMode||this.studioRequested||document.hidden||
      this.manualBoardProfile||this.profileOverride||params.has("board")||params.has("profile")||
      !connection?.stop||connection.editing!==false||connection.connection.connected===false||
      this.eventRulesGeneration!==connection.generation||
      !!this.shadowRoot?.querySelector(".editor")});
}
// Automatic changes use the same confirmed, server-checked switch as manual selection.
async tickRotation(){
  const connection=this.displayConnection;
  this.observeBoardEvents();
  if(!this.ready||!this.panelView||this.previewMode||this.studioRequested||document.hidden||
    this.manualBoardProfile||connection?.editing!==false||this.shadowRoot.querySelector(".editor")){
    this.rotationClock?.reset();return;
  }
  if(this.syncing||this.controlRequest||connection.profileSwitch||connection.pending||!connection.stop)return;
  const fallback=this.automaticBoardSelection;
  const plans=this.baseConfig?.rotations;
  const plan=plans&&hasOwn(plans,this.registeredDeviceId)?plans[this.registeredDeviceId]:null;
  if(!plan&&!this.rotationActive&&!this.eventActive&&!this.eventClient){this.rotationClock?.reset();return;}
  this.rotationClock??=createRotationClock();
  const clock=this.rotationClock;
  const now=performance.now();
  const rotation=clock.sample({model:this.boardModel,plan,fallback,now,generation:connection.generation});
  if(!rotation)return;
  const result=this.eventClient?.select(this.boardModel,rotation.selection,now)||rotation;
  const event=result.selection.source==="event",rotating=result.selection.source==="rotation";
  if(!(event?result.retryAllowed:rotation.retryAllowed))return;
  if(!event&&!rotating&&!this.rotationActive&&!this.eventActive)return;
  const profile=result.selection.profile;
  if(profile===this.activeProfile){this.rotationActive=rotating;this.eventActive=event;return;}
  try{
    await connection.selectProfile(profile,patch=>{
      this.pendingBoardProfile=profile;
      try{
        this.rotationActive=rotating;this.eventActive=event;
        this.closeDetailDialogs();clearTimeout(this.returnTimer);this.mode="normal";
        this.setBaseConfig(this.baseConfig);this.remoteLayout=patch;
        this.applyConfig(this.setBaseConfig(this.baseConfig));
      }finally{this.pendingBoardProfile=undefined;}
    });
  }catch{(event?this.eventClient:clock).reject(profile,performance.now());}
}
get profileName(){
  const automatic=this.automaticProfileName;
  return visiblePanelProfile({model:this.boardModel,automatic,manual:this.manualBoardProfile,
    active:this.activeProfile,rotating:this.rotationActive||this.eventActive,
    eligible:!this.studioRequested&&this.panelView&&!this.previewMode});
}
async chooseBoard(name){
  if(!this.panelView||this.previewMode||this.studioRequested||this.cfg.kiosk==="yes"||
      this.shadowRoot.querySelector(".editor"))throw Error("Manuelt skift er ikke tilgængeligt her.");
  if(this.displayConnection?.editing!==false)throw Error("Live-redigering eller skærmforbindelse er ikke klar.");
  const automatic=this.automaticProfileName;
  const profile=name===null?automatic:name;
  if(name!==null&&!this.boardModel.profiles.has(name))throw Error("LiveBoardet er ikke tilgængeligt.");
  await this.applyBoardSelection(this.displayConnection,profile,name);
}
async receiveControlSwitch(request,connection,generation){
  if(typeof request?.board_id!=="string"||!/^[0-9a-f]{32}$/.test(request.board_id)||
      typeof request.expected_profile!=="string"||this.controlRequest||
      (request.request_id!==undefined&&(typeof request.request_id!=="string"||
        !/^[0-9a-f]{32}$/.test(request.request_id))))return;
  const eligible=()=>{
    const params=new URLSearchParams(location.search);
    return this.isConnected&&this.ready&&this.panelView&&!!this.registeredDeviceId&&
      !this.previewMode&&!this.studioRequested&&!this.profileOverride&&
      !params.has("board")&&!params.has("profile")&&!this.syncing&&!this.shadowRoot?.querySelector(".editor")&&
      this.displayConnection===connection&&connection.generation===generation&&connection.stop&&
      !connection.closed&&!connection.superseded&&!connection.pending&&!connection.profileSwitch&&
      connection.editing===false&&connection.connection.connected!==false&&
      (this.activeProfile||"")===request.expected_profile;
  };
  if(!eligible())return;
  this.controlRequest=request;
  try{
    const previous=this.baseConfig,manual=this.manualBoardProfile;
    const fresh=await this.requestBoardConfig();
    if(!eligible()||this.baseConfig!==previous||this.manualBoardProfile!==manual)return;
    const profile=boardReadModel(fresh).boards.get(request.board_id)?.name;
    if(!profile)return;
    // Like a manual selection: hold the board until another selection, Auto or reload.
    // The device's normal WS request still checks its profile, owner access and live lock.
    await this.applyBoardSelection(connection,profile,profile,fresh,request.board_id,request.request_id);
  }finally{this.controlRequest=null;}
}
async applyBoardSelection(connection,profile,manual,base=this.baseConfig,boardId,requestId){
  await connection.selectProfile(profile,patch=>{
    // Hold the previously calculated target stable across a possible schedule boundary.
    this.pendingBoardProfile=profile;
    try{
      this.manualBoardProfile=manual;
      this.rotationActive=false;this.eventActive=false;this.eventClient?.reset();this.rotationClock?.reset();
      this.closeDetailDialogs();
      clearTimeout(this.returnTimer);
      this.mode="normal";
      this.setBaseConfig(base);
      this.remoteLayout=patch;
      this.applyConfig(this.setBaseConfig(this.baseConfig));
    }finally{this.pendingBoardProfile=undefined}
  },boardId,requestId);
}
setBaseConfig(base){
  this.baseConfig=base;
  // Resolve the freshly filtered model before considering the previously active board.
  const selected=this.profileName;
  const profile=this.pendingBoardProfile??selected;
  if(this.manualBoardProfile&&!this.boardModel?.profiles.has(this.manualBoardProfile))this.manualBoardProfile=null;
  if((this.rotationActive||this.eventActive)&&!this.boardModel?.profiles.has(profile)){
    this.rotationActive=false;this.eventActive=false;this.eventClient?.reset();
    this.rotationClock?.reset();
  }else if((this.rotationActive||this.eventActive)&&this.pendingBoardProfile===undefined&&this.activeProfile!==profile){
    this.rotationActive=false;this.eventActive=false;this.eventClient?.reset();
    this.rotationClock?.reset();
  }
  if(this.activeProfile!==profile){
    this.remoteLayout={};
    if(this.displayConnection)this.displayConnection.saved={};
  }
  this.activeProfile=profile;
  return withLayoutDefaults({...resolveProfile(base,profile),...this.remoteLayout,_activeProfile:profile||""});
}
connectDisplay(){
  if(this.studioRequested||this.previewMode||!this._hass.connection?.subscribeMessage)return;
  this.displayConnection?.close();
  this.rotationClock?.reset();this.eventClient?.reset();
  this.eventRulesGeneration=0; // Initial config came from the start request for this device.
  this.displayConnection=new DisplayConnection(this,patch=>{
    this.remoteLayout=patch;
    this.observeBoardEvents();
    const next=this.setBaseConfig(this.baseConfig);
    if(JSON.stringify(next)===JSON.stringify(this.cfg))return false;
    this.applyConfig(next);
    return true;
  });
}
set hass(h){
  const roleChanged=this._hass?.user?.is_admin!==h?.user?.is_admin;
  if(roleChanged||this._hass?.user?.id!==h?.user?.id||this._hass?.connection!==h?.connection){
    this.surveillance?.close();this.invalidateGoogleBusy();
  }
  if(this.mediaView?.dialog.open&&(roleChanged||this._hass?.user?.id!==h?.user?.id))this.mediaView.dialog.close();
  if(this.ready&&(!h?.user?.is_admin||h.user.id!==this._hass?.user?.id)){
    const editor=this.shadowRoot.querySelector(".editor");
    if(editor){editor.dispose();editor.remove();this.studioOpened=false}
  }
  this._hass=h;
  if(!this.ready&&this.isConnected)this.start();
  if(this.ready){
    if(roleChanged){
      if(this.activeProfile!==this.profileName)this.applyConfig(this.setBaseConfig(this.baseConfig));
      else this.updateToolbar();
      this.openRequestedStudio();
    }
    this.observeBoardEvents();
    this.refresh();
    if(this.mediaView?.dialog.open)this.mediaView.refresh();
    this.shadowRoot.querySelector(".editor")?.refreshPreview?.(h);
  }
}
mediaButton(widgetActions){
  const button=document.createElement("button");
  button.type="button";
  button.className="tl-media-open";
  button.title="Mediecenter";
  button.setAttribute("aria-label","Mediecenter");
  button.textContent="♫";
  const caption=document.createElement("span");
  caption.textContent=" Medier";
  button.append(caption);
  button.onclick=()=>{
    if(!this.isConnected||!button.isConnected||this.previewMode||this.mediaView?.dialog.open)return;
    const view=mediaCenter(()=>this._hass,document,widgetActions);
    const {dialog}=view;
    this.mediaView=view;
    this.shadowRoot.append(dialog);
    dialog.addEventListener("close",()=>{
      dialog.remove();
      if(this.mediaView!==view)return;
      this.mediaView=null;
      if(button.isConnected)button.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
  };
  return button;
}
updateToolbar(){
  const tools=this.shadowRoot.querySelector(".tools");
  const admin=!this.previewMode&&this._hass.user?.is_admin===true;
  const kiosk=this.cfg.kiosk==="yes"&&(!admin||!!this.profileName);
  tools.querySelector("#edit").hidden=!admin;
  tools.hidden=!!this.previewMode||kiosk;
  this.boardSwitch?.refresh();
}
openRequestedStudio(){
  if(this.studioRequested&&!this.studioOpened){
    this.studioOpened=true;
    this.openStudio();
  }
}
connectedCallback(){if(!this.previewMode&&this._hass&&!this.ready)this.start()}
requestBoardConfig(){
  const req={type:"tiny_liveboard/get"};
  if(this.panelView&&!this.studioRequested&&!this.previewMode){
    this.registeredDeviceId=this.registeredDeviceId||deviceId();
    req.device=this.registeredDeviceId;
  }
  return this._hass.callWS(req);
}
async start(){if(this.starting||this.startRetry)return;this.starting=true;this.debug("dashboard_start","started");const generation=this.generation??0;if(!this.shadowRoot)this.attachShadow({mode:"open"});try{this.cfg=this.setBaseConfig(await this.requestBoardConfig())}catch(error){this.debug("config_load",errorKind(error));this.starting=false;this.ready=false;this.shadowRoot.textContent="LiveBoard "+frontendVersion+" afventer forbindelse til Home Assistant";
installDebugPanel(this.shadowRoot,frontendVersion);
if(this.isConnected)this.startRetry=setTimeout(()=>{this.startRetry=0;this.start()},5000);
return}this.starting=false;if(!this.isConnected||generation!==(this.generation??0)){if(this.isConnected)this.start();return}this.mode="normal";this.debug("config_load","ok");try{this.render()}catch(error){
  this.debug("dashboard_render",errorKind(error));
  this.studioError=error.name||"Error";
  this.shadowRoot.textContent="Tiny LiveBoard "+frontendVersion+" kunne ikke starte ("+this.studioError+"). Genindlæs siden.";
  installDebugPanel(this.shadowRoot,frontendVersion);
  return;
}this.debug("dashboard_render","ok");this.ready=true;this.connectDisplay();this.updateToolbar();this.openRequestedStudio();
this.lastVisibleRefresh=Date.now();
this.resumeBoard=()=>{
  if(!this.ready||!this.isConnected)return;
  this.toggleAttribute("data-tl-suspended",document.hidden);
  if(document.hidden){refreshCameraStandby(this);this.invalidateGoogleBusy();this.rotationClock?.reset();this.eventClient?.reset();void this.heartbeat();return}
  this.lastVisibleRefresh=Date.now();
  this.layout();this.refresh();applyTheme(this,this.cfg);this.updateTickerSpeed();
  void this.syncConfig();void this.heartbeat();this.displayConnection?.measure();
  if(!this.studioRequested)void this.updateNews();
};
document.addEventListener("visibilitychange",this.resumeBoard);
window.addEventListener("online",this.resumeBoard);
window.addEventListener("pageshow",this.resumeBoard);
this.toggleAttribute("data-tl-suspended",document.hidden);
this.timer=setInterval(()=>{
  if(document.hidden)return;
  const now=Date.now();
  if(now-this.lastVisibleRefresh>15000){this.resumeBoard();return}
  this.lastVisibleRefresh=now;void this.tickRotation();this.refresh();if(["schedule","auto","sun"].includes(this.cfg.boardTheme))applyTheme(this,this.cfg)
},1000);if(!this.studioRequested)this.newsTimer=setInterval(()=>{if(!document.hidden)this.updateNews()},60000);this.syncTimer=setInterval(()=>{if(!document.hidden)this.syncConfig()},10000);this.heartbeatTimer=setInterval(()=>this.heartbeat(),30000);this.heartbeat();if(!this.studioRequested)this.updateNews()}
async heartbeat(){if(this.studioRequested||!this.clientWidth||!this.clientHeight)return;const screen=new URLSearchParams(location.search).get("screen");if(!screen||!this.isConnected||!hasOwn(this.baseConfig?.screens||{},screen)||this.heartbeatBusy)return;this.heartbeatBusy=true;try{await this._hass.callWS({type:"tiny_liveboard/screen_heartbeat",screen,profile:this.activeProfile||"",visible:!document.hidden,revision:this.baseConfig._revision??0,viewport:{width:this.clientWidth,height:this.clientHeight}})}catch{}finally{this.heartbeatBusy=false}}
async syncConfig(){if(this.syncing||this.controlRequest||this.displayConnection?.profileSwitch||!this.isConnected||this.shadowRoot.querySelector(".editor"))return;this.syncing=true;const connection=this.displayConnection,generation=connection?.generation;try{const cfg=await this.requestBoardConfig();if(connection!==this.displayConnection||generation!==connection?.generation||!this.isConnected||this.displayConnection?.profileSwitch||this.shadowRoot.querySelector(".editor")||!cfg||typeof cfg!=="object")return;this.eventRulesGeneration=generation;
  const key=devicePlanKey(this.registeredDeviceId);
  const ownPlan=config=>JSON.stringify([config?.screens?.[key],(config?.schedules||[]).filter(rule=>rule.screen===key)]);
  if(key&&cfg.screens?.[key]&&ownPlan(cfg)!==ownPlan(this.baseConfig)){
    this.manualBoardProfile=null;this.rotationActive=false;this.eventActive=false;
    this.eventClient?.reset();this.rotationClock?.reset();
  }
  if(JSON.stringify(cfg)!==JSON.stringify(this.baseConfig)||this.activeProfile!==this.profileName){this.applyConfig(this.setBaseConfig(cfg))}}catch{/* Keep last working configuration while disconnected. */}finally{this.syncing=false}}
closeDetailDialogs(){for(const dialog of this.shadowRoot?.querySelectorAll('dialog[open]')||[]){try{dialog.close()}catch{}}}
disconnectedCallback(){this.surveillance?.close(false);this.destroyMorningCards();this.invalidateGoogleBusy();this.rotationActive=false;this.eventActive=false;this.eventClient?.reset();this.rotationClock?.reset();this.closeDetailDialogs();if(this.resumeBoard){document.removeEventListener("visibilitychange",this.resumeBoard);window.removeEventListener("online",this.resumeBoard);window.removeEventListener("pageshow",this.resumeBoard);this.resumeBoard=null}this.debugCameraObserver?.disconnect();this.displayConnection?.close();this.displayConnection=null;this.remoteLayout={};clearTimeout(this.startRetry);this.startRetry=0;this.generation=(this.generation??0)+1;clearInterval(this.syncTimer);clearInterval(this.heartbeatTimer);clearTimeout(this.returnTimer);clearInterval(this.timer);clearInterval(this.newsTimer);this.shadowRoot?.querySelector(".editor")?.dispose?.();this.observer?.disconnect();this.cameras?.forEach(c=>c.close());this.publicPrices?.clear();this.wallOffers?.clear();this.dmiRequests?.clear();this.dmiForecastRequests?.clear();this.ready=false;this.studioOpened=false}
render(){this.surveillance?.close(false);this.destroyMorningCards();this.closeDetailDialogs();this.debugCameraObserver?.disconnect();applyTheme(this,this.cfg);this.observer?.disconnect();this.cameras?.forEach(c=>c.close());this.shadowRoot.innerHTML=`<style>:host{display:block;position:relative;height:100%;background:#07111e;color:#eef6ff;font:16px system-ui;}.board{position:absolute;inset:0;margin:auto;width:var(--tl-width,100%);height:var(--tl-height,100%);display:grid;grid-template-rows:minmax(0,1fr) clamp(20px,calc(6 * var(--tl-host-height,3px)),52px);overflow:hidden}.stage{position:relative;overflow:hidden}.camera{position:absolute;transition:left .55s cubic-bezier(.22,1,.36,1),top .55s cubic-bezier(.22,1,.36,1),width .55s cubic-bezier(.22,1,.36,1),height .55s cubic-bezier(.22,1,.36,1),opacity .35s ease;overflow:hidden;border-radius:12px;cursor:pointer}.camera{background:#172636}.camera video{width:100%;height:100%;object-fit:contain;display:block}.camera-status{position:absolute;bottom:8px;left:8px;background:#07111ecc;padding:4px 8px;border-radius:4px;font-size:12px;pointer-events:none}.camera-diag{position:absolute;right:8px;bottom:8px;z-index:3;background:#07111ee8;color:white;border:1px solid #ffffff44;border-radius:6px;padding:5px 9px}.camera-metrics{position:absolute;right:8px;bottom:44px;z-index:3;background:#07111eee;padding:10px;border-radius:8px;max-width:85%;font-size:13px;white-space:pre-line;pointer-events:none}.camera-metrics[hidden]{display:none}.temp{font-size:clamp(30px,7vw,110px)}.ticker{display:flex;align-items:center;background:#174e85;overflow:hidden}.ticker b,.date{padding:0 16px;white-space:nowrap}.date{background:#0b192b;height:100%;display:flex;align-items:center}.track{flex:1;overflow:hidden}.news{width:max-content;white-space:nowrap;animation:scroll 25s linear infinite}@media(prefers-reduced-motion:reduce){.camera{transition:none}}@keyframes scroll{from{transform:translateX(var(--ticker-start,50vw))}to{transform:translateX(-100%)}}button,input,select{font:inherit}button{cursor:pointer}.editor{position:absolute;inset:5%;background:#15273b;padding:20px;z-index:20;overflow:auto}.editor label{display:block;margin:12px}.editor select,.editor input{max-width:90%}.day{background:#ffffff12;padding:12px;border-radius:8px}.tools{position:absolute;right:12px;top:12px;z-index:40}.ticker{min-width:0;gap:0}.track{min-width:0}.ticker b,.date{font-size:clamp(10px,1.6vw,16px);padding-inline:clamp(4px,1vw,16px)}.date{flex-shrink:0;font-variant-numeric:tabular-nums}.news{font-size:clamp(12px,1.8vw,19px)}.camera,.ha-widget{box-shadow:0 4px 18px #0003}.tools button,.editor button{border:1px solid #ffffff30;border-radius:8px;background:#233d56;color:#eef6ff;padding:7px 12px}.tools button:focus-visible,.editor button:focus-visible{outline:2px solid #9cd5ff;outline-offset:2px}.editor{box-sizing:border-box;inset:clamp(4px,3%,24px);border:1px solid #ffffff30;border-radius:14px;overscroll-behavior:contain}.editor fieldset{min-width:0;border:1px solid #ffffff25;border-radius:10px;margin:12px 0;padding:12px}.editor input,.editor select,.editor textarea{box-sizing:border-box;background:#0d1c2c;color:#eef6ff;border:1px solid #ffffff40;border-radius:6px;padding:6px;max-width:100%}.editor input[type=checkbox]{accent-color:#77b9ef}.editor textarea{width:100%;min-height:70px}.editor button{margin:3px}.editor button:disabled{opacity:.5;cursor:wait}.camera-status{max-width:75%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.board[data-narrow="true"] .ticker b{overflow:hidden;text-overflow:ellipsis}.board[data-narrow="true"] .date{overflow:hidden}@media(max-width:600px){.editor{padding:10px}.editor label{margin:6px}.tools{top:4px;right:4px}}@media(prefers-reduced-motion:reduce){.news{animation:none;white-space:normal;width:auto;max-height:2.5em;overflow:hidden}.camera{transition:none!important}}${themeCSS}${radarCardCSS}
.news-source-icon{width:1.25em;height:1.25em;object-fit:contain;vertical-align:middle}.news-badge{display:inline-flex;align-items:center}
.news-article-image{display:block;max-width:100%;max-height:38vh;object-fit:contain;margin:12px auto;border-radius:var(--tl-radius)}.news-article-image[hidden]{display:none}
.calendar-dots{display:flex;justify-content:center;gap:4px}.calendar-dots i{width:6px;height:6px;border-radius:50%;background:#3b82f6}.calendar-dots i[data-type="agenda"]{background:#c084fc}.calendar-dots i[data-type="snapshots"]{background:#22c55e}.calendar-dots i[data-type="recordings"]{background:#ef4444}.calendar-dots i[data-type="motion"]{background:#eab308}.calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center}.calendar-grid button{min-height:42px}.calendar-grid button[aria-pressed="true"]{background:var(--tl-accent);color:var(--tl-bg)}.calendar-nav{display:flex;align-items:center;justify-content:space-between;gap:8px}.news-calendar input{width:100%;box-sizing:border-box;margin:12px 0}.news-calendar section{display:flex;gap:8px;margin:6px 0}.news-calendar section button:first-child{flex:1;text-align:left}#news-calendar{background:transparent;color:inherit;border:0;font-size:1.2em;cursor:pointer} .media-grid.media-timeline{display:flex;flex-direction:column;gap:12px;border-left:2px solid var(--tl-accent);padding-left:14px}.media-timeline h3{margin:12px 0 0;color:var(--tl-text)}.media-timeline section{position:relative}.media-timeline section:before{content:"";position:absolute;left:-20px;top:18px;width:10px;height:10px;border-radius:50%;background:var(--tl-accent)}.media-gallery input,.media-gallery select{max-width:100%;padding:8px;border-radius:8px;background:var(--tl-surface);color:var(--tl-text)} .studio-nav{position:sticky;top:0;z-index:4;display:flex;gap:8px;overflow-x:auto;background:var(--tl-surface);padding:10px 0;scrollbar-width:thin}.studio-nav button{flex:none;padding:10px 16px;border:1px solid var(--tl-accent);border-radius:10px}.studio-nav button[aria-pressed="true"]{background:var(--tl-accent);color:#101820;font-weight:700}.studio-section[hidden]{display:none!important}.studio-section{padding:12px 0;min-height:35vh}.studio-section fieldset{background:var(--tl-bg)}.studio-section label{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.studio-section input:not([type=checkbox]),.studio-section select,.studio-section textarea{padding:8px;border-radius:8px;max-width:100%;box-sizing:border-box}.studio-footer{position:sticky;bottom:0;z-index:4;background:var(--tl-surface);display:flex;gap:10px;padding:12px 0}.studio-footer button{padding:12px 24px;border-radius:10px}.studio-footer button:first-child{background:var(--tl-accent);color:#101820;font-weight:700}.editor h2{margin:0 0 8px}.news-reader p{font-size:inherit;line-height:1.55}.news-reader{width:min(1100px,92vw)!important;font-size:calc(clamp(18px,2.8vh,30px) * var(--tl-scale-reader,1))!important}.capture-tools button{min-width:44px;min-height:44px} .stage .camera .camera-status,.stage .camera .camera-diag,.stage .camera .camera-metrics{display:none!important} .motion-bounds{position:absolute;box-sizing:border-box;border:2px solid #00ffba;z-index:9;pointer-events:none}.motion-bounds[hidden]{display:none} .motion-indicator{position:absolute;top:8px;left:8px;z-index:10;background:#b51e30;color:white;border-radius:5px;padding:5px 9px;font-size:12px;font-weight:bold;pointer-events:none}.motion-indicator[hidden]{display:none} .media-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.media-grid section{min-width:0;background:var(--tl-bg);padding:8px;border-radius:8px}.media-grid img,.media-grid video{width:100%;max-height:180px;object-fit:contain}.media-grid small{display:block;overflow-wrap:anywhere;margin:6px 0}.media-grid button{margin:3px}.media-gallery input,.media-gallery select{max-width:100%;margin:5px;padding:8px} .capture-tools{position:absolute;bottom:8px;right:8px;z-index:12;display:flex;align-items:center;gap:6px;background:#0009;border-radius:9px;padding:5px;color:white}.capture-tools[hidden]{display:none!important}.capture-tools button{display:grid;place-items:center;background:#ffffff16;border:1px solid #ffffff30;border-radius:50%;color:white;padding:6px;cursor:pointer;transition:background .18s,transform .18s}.capture-tools button:hover,.capture-tools button:focus-visible{background:#ffffff40;outline:2px solid var(--tl-accent)}.capture-tools button:active{transform:scale(.92)}.capture-tools button[data-recording="true"]{background:#b91c1c;border-color:#ff8888}.capture-tools{backdrop-filter:blur(12px);border:1px solid #ffffff25;border-radius:28px!important;padding:6px!important}.capture-tools span{padding:0 5px;font-variant-numeric:tabular-nums}@media(prefers-reduced-motion:reduce){.capture-tools button{transition:none}}.capture-tools span{font-size:11px;max-width:130px;overflow-wrap:anywhere}.capture-tools .rec-stop{display:none}.capture-tools [data-recording="true"] .rec-stop{display:block}.capture-tools [data-recording="true"] .rec-dot{display:none} .news-item{display:inline-flex;align-items:center;gap:10px;margin-right:36px;background:none;border:0;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}.news-badge{display:inline-flex;align-items:center;background:#fff;color:#172636;font-weight:800;border-radius:4px;padding:3px 7px;font-size:.8em}.news-badge[data-source="DR"]{background:#000;color:white}.news-badge[data-source="TV 2"]{background:#d71920;color:white}.news-reader{box-sizing:border-box;width:min(760px,94vw);max-height:88vh;overflow:auto;background:var(--tl-surface,#15273b);color:var(--tl-text,#fff);border:1px solid var(--tl-accent,#64aaff);border-radius:var(--tl-radius,12px);padding:clamp(16px,4vw,36px)}.news-reader::backdrop{background:#000a}.news-reader header,.news-reader footer{display:flex;justify-content:space-between;gap:12px}.news-reader article{white-space:pre-wrap;line-height:1.65;margin:24px 0}.news-reader button{background:var(--tl-bg,#07111e);color:inherit;border:1px solid var(--tl-accent,#64aaff);border-radius:8px;padding:10px;cursor:pointer}.news-reader button:disabled{opacity:.4}
.board{box-sizing:border-box;grid-template-rows:minmax(0,1fr) minmax(44px,auto);text-size-adjust:100%;-webkit-text-size-adjust:100%}

.camera[data-auto-stack="true"]{transition-property:opacity}
.camera[hidden],.tools[hidden],.camera-diag[hidden]{display:none!important}
.preview-board[aria-hidden="true"]{pointer-events:none}
.tl-media-open{min-width:44px;min-height:44px}
@media(max-width:640px){.tools .tl-media-open span{display:none}}
.studio-preview-controls{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.studio-preview-window{position:relative;margin:12px auto;max-width:100%;overflow:hidden;background:var(--tl-bg)}

.ticker{min-height:48px}
.ticker button{min-height:calc(44px * max(1,var(--tl-text-scale,1)))}
.ticker b,.ticker .date{font-size:calc(14px * var(--tl-text-scale,1));padding-inline:8px}
.ticker .news{font-size:max(16px,calc(18px * var(--tl-text-scale,1) * var(--tl-scale-ticker,1)))}
.ticker .news-item{font-size:inherit}
.board[data-narrow="true"] .ticker{display:grid;grid-template-columns:auto 44px minmax(0,1fr);grid-template-rows:auto auto}
.board[data-narrow="true"] .ticker b{max-width:none;grid-column:1}
.board[data-narrow="true"] .ticker .date{grid-column:3;grid-row:1;justify-content:flex-end;max-width:none}
.board[data-narrow="true"] .ticker .track{grid-column:1/-1;grid-row:2;width:100%}
.tools button,.editor button,.editor select,.editor input:not([type=checkbox]):not([type=range]):not([type=hidden]),.capture-tools button,.camera-diag{min-height:44px}
.tools button,.capture-tools button,.camera-diag{min-width:44px;min-height:calc(44px * max(1,var(--tl-text-scale,1)))}
.editor{inset:4px;touch-action:pan-y;z-index:60}
.editor label{overflow-wrap:anywhere}
.studio-preview-controls [hidden],.studio-nav [hidden]{display:none!important}
.studio-opening{position:absolute;top:56px;right:8px;z-index:19;max-width:calc(100% - 16px);padding:8px 12px;background:var(--tl-bg);color:var(--tl-text);border-radius:8px}
.studio-opening:empty{display:none}
.editor input,.editor select,.editor textarea{font-size:16px}
.news-article-reader header{position:sticky;top:0;z-index:2;background:var(--tl-surface);padding:4px 0}.article-actions{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.article-actions button,.article-actions a{display:inline-grid;place-items:center;min-width:40px;min-height:42px;box-sizing:border-box}.news-article-reader article{font-size:var(--tl-article-text,18px);line-height:1.55}.news-article-reader h2{font-size:calc(var(--tl-article-text,18px) * 1.35)}.camera-display-name{position:absolute;bottom:6px;left:6px;max-width:90%;overflow-wrap:anywhere;padding:3px 7px;background:#000a;color:white;border-radius:4px;pointer-events:none;z-index:2}.camera-status{z-index:2;top:8px;bottom:auto;white-space:normal}.camera-status:empty{display:none}
.camera-restart{position:absolute;top:48px;left:8px;z-index:4;min-height:44px}
.camera-status,.capture-tools{font-size:calc(14px * var(--tl-text-scale,1))}
.capture-tools span{overflow-wrap:anywhere}
.ha-widget{font-size:calc(16px * var(--tl-text-scale,1))}
.ha-widget[hidden]{display:none!important}
.board.widget-focused{grid-template-rows:minmax(0,1fr)!important}
.board.widget-focused .ticker,.board.no-news-dock .ticker{display:none}
.board.no-news-dock{grid-template-rows:minmax(0,1fr)!important}
.element-fade:not([hidden]){animation:element-fade .25s ease-out}
@keyframes element-fade{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.element-fade:not([hidden]){animation:none}}
.layout-element{position:absolute;border:1px dashed #a4d2ff99;box-sizing:border-box;touch-action:none;overflow:hidden;cursor:move;background:transparent}
.layout-element[data-selected="true"]{border:2px solid #7dd3fc;box-shadow:inset 0 0 0 1px #041522;cursor:move}
.layout-element[data-inactive="true"]{border-style:dotted;opacity:.6}
.layout-element-name{display:inline-block;background:#081522dc;color:#eef6ff;font-size:12px;padding:3px 6px;pointer-events:none}
.layout-element-handle{display:none;position:absolute;right:0;bottom:0;width:44px;height:44px;text-align:right;padding:3px;color:#d4edff;background:#153756b8;cursor:nwse-resize}
.layout-element-handle.layout-handle-top{top:0;bottom:auto}
.layout-element[data-selected="true"][data-locked="false"] .layout-element-handle{display:block}
.editor [data-interactive="true"] .layout-element{display:none}
.editor [data-interactive="true"] .studio-preview-window{pointer-events:auto!important}
.editor .studio-preview-window{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;margin:0;pointer-events:none}
.editor details{border:1px solid #b7d6ee42;border-radius:8px;padding:6px;margin-block:6px}
.editor summary{min-height:40px;cursor:pointer;padding:8px}
.editor .studio-nav button{display:inline-flex;align-items:center;gap:4px}
.editor .studio-nav button ha-icon{--mdc-icon-size:18px}
.studio-layer-list{max-height:265px;overflow:auto}
.studio-layer-row{display:flex;gap:3px;align-items:center}
.studio-layer-drag{display:grid;place-items:center;min-height:44px;width:44px;touch-action:none;cursor:grab}
.studio-layer-row button{text-align:left;flex:1}
.editor button[aria-pressed="true"]{outline:2px solid #7dd3fc}
.element-designed{isolation:isolate;background:transparent!important}
.element-designed::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;border-radius:inherit;background:var(--element-bg);opacity:var(--element-bg-opacity,1)}
.ha-widget{box-shadow:none}
.ha-widget ha-icon,.ha-widget .news-source-icon{--mdc-icon-size:var(--element-icon-size,20px);color:var(--element-icon-color,currentColor)}
.ha-widget .news-source-icon{width:var(--element-icon-size,1.25em);height:var(--element-icon-size,1.25em)}
.ha-widget>.widget-content{margin:var(--element-margin,0px)}
.ha-widget:not(.widget-card)>:not(.element-background):not(.widget-fullscreen),.camera>video,.camera>ha-camera-stream{opacity:var(--element-content-opacity,1)}
.ha-widget:not(.widget-card){padding:var(--element-content-padding,12px)!important;gap:var(--element-gap,6px)!important}
${frameCSS}
.widget-image{display:block;width:100%;height:100%}
.widget-text{white-space:pre-wrap;overflow-wrap:anywhere}
.ha-widget[data-kind="news"]{gap:0!important}
.ha-widget>.widget-content,.ha-widget>.widget-title,.ha-widget:not(.widget-card)>:not(.widget-fullscreen){
  zoom:var(--element-content-scale,1)
}
.news-widget{position:relative;overflow:hidden;display:flex;align-items:center;gap:6px}
.widget-news-header{z-index:1;display:flex;flex:none;align-items:center;gap:4px}
.ha-widget[data-kind="news"]{border-radius:0!important}
.widget-news-header{align-self:stretch}
.widget-news-clock{min-width:max-content;display:grid;align-content:center;justify-items:start;gap:1px;padding:3px 10px;background:#102c47;color:#fff;line-height:1.15}
.widget-news-clock strong{font-size:1.1em;font-variant-numeric:tabular-nums}
.widget-news-clock small{font-size:.74em;white-space:nowrap}
.widget-news-calendar{min-height:40px;min-width:40px}
@media (hover:hover){.widget-news-track:hover{animation-play-state:paused}}
.widget-news-track{display:flex;width:max-content;min-width:max-content;gap:var(--element-gap,12px);animation-timing-function:linear;animation-iteration-count:infinite}
.morning-news-footer{background:linear-gradient(100deg,var(--tl-surface,#0a253a),var(--tl-bg,#071322));
  border:1px solid var(--tl-accent,#61adce);border-radius:8px;gap:7px;min-width:0;padding:0 6px}
.morning-news-footer .wall-news-open{border:1px solid currentColor;border-radius:7px;color:inherit;background:var(--tl-surface,#12304d);
  align-self:center;white-space:nowrap;min-height:32px;padding:3px 7px;font-size:clamp(11px,1vw,17px)}
.morning-news-footer .wall-news-open::before{content:"◉";margin-right:.45em}
.morning-news-window{flex:1;min-width:0;overflow:hidden;align-self:stretch;display:flex;align-items:center}
.morning-news-window:focus-within{overflow:auto}
.morning-news-window:focus-within .widget-news-track{animation:none!important;transform:none!important}
.morning-news-window .news-static{width:100%;overflow:auto;align-items:center;height:100%}
@keyframes morning-news-scroll{0%,7%{transform:translateX(0)}100%{transform:translateX(-100%)}}
.morning-news-meta{flex:none;display:flex;gap:9px;white-space:nowrap;font-size:clamp(10px,.87vw,16px);
  font-variant-numeric:tabular-nums;padding-inline-start:6px;border-inline-start:1px solid var(--tl-accent,#61adce)}
@media(max-width:600px){.morning-news-meta .morning-news-latest{display:none}.morning-news-footer{gap:4px}}
@media(prefers-reduced-motion:reduce){.morning-news-window{overflow:auto}.morning-news-window .widget-news-track{animation:none!important;transform:none!important}}
.widget-news-track.news-static{width:auto;min-width:0;overflow:auto}
.widget-news-item{display:inline-flex;align-items:center;flex:none;font:inherit;color:inherit;background:none;border:0;min-height:44px;gap:var(--element-gap,8px)}
@keyframes widget-news-scroll{from{transform:translateX(var(--widget-news-travel,80vw))}to{transform:translateX(-100%)}}
.ha-widget.widget-card{justify-content:flex-start!important}
.widget-content{min-height:0;flex:1;overflow:auto}
.widget-title{padding:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.widget-expandable>.widget-title{min-height:42px;box-sizing:border-box;padding-inline-start:52px}
.ha-widget.widget-expandable.widget-titled>.widget-content{padding-top:0}
.ha-widget.widget-expandable>.widget-content{padding-top:42px}
.ha-widget>.widget-fullscreen{position:absolute;top:0;left:0;z-index:4;min-width:44px;min-height:42px;border:1px solid #a3c6e177;border-radius:8px;color:var(--tl-text);background:#081522e8;font-size:18px;cursor:pointer}
@media(pointer:coarse){.news-calendar button{min-height:44px}}
${studioCSS}
${templatePickerCSS}
${timeSwitchCSS}
${boardSwitchCSS}
${wallCSS}
${timeProfileCSS}
${morningClockCSS}
${surveillanceCSS}
.ha-widget{min-width:0;min-height:0;box-sizing:border-box}.ha-widget>.widget-content{min-width:0;min-height:0;max-width:100%;box-sizing:border-box;overscroll-behavior:contain}.ha-widget>.widget-title{max-width:100%;flex-shrink:0;overflow-wrap:anywhere}.ha-widget .widget-content :is(img,canvas,video){max-width:100%;box-sizing:border-box}.ha-widget .widget-content :is(button,input,select){max-width:100%;box-sizing:border-box}
.ha-widget[data-kind="lovelace"] .widget-content{min-width:0;min-height:0;max-width:100%;overflow:auto;overscroll-behavior:contain}.ha-widget[data-kind="lovelace"] .widget-content>*{box-sizing:border-box;min-width:0;max-width:100%}.ha-widget .widget-title{min-width:0;overflow-wrap:anywhere}
.tl-analog-clock{display:block;width:100%;height:auto;max-height:80%;min-height:0;flex-shrink:1}.widget-content.tl-clock-analog{display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
.tl-google-busy{display:block;overflow-wrap:anywhere;margin:4px 0;color:var(--tl-text,#eef6ff)}.tl-google-busy[hidden]{display:none}
.widget-agenda{min-width:0;max-width:100%;overflow:auto}.widget-agenda .agenda-row,.widget-agenda .agenda-summary{overflow-wrap:anywhere;min-width:0}.widget-agenda .agenda-summary{display:block;opacity:.8;font-size:.8em}
.ticker:focus-within .news,.ticker:hover .news{animation-play-state:paused}
@media(prefers-reduced-motion:reduce){.ticker .news{animation:none!important;transform:none!important;max-width:100%;overflow-x:auto}}
.news-reader article{overflow-wrap:anywhere;line-height:1.55;max-width:100%}.news-reader .news-article-image{max-height:40vh;width:auto;max-width:100%;object-fit:contain}
:host([data-tl-suspended]) .board,:host([data-tl-suspended]) .board *,:host([data-tl-suspended]) .board *::before,:host([data-tl-suspended]) .board *::after{animation-play-state:paused!important}
.camera .camera-display-name,.board.wall-dashboard .camera .camera-display-name{left:4px;bottom:4px;max-width:calc(100% - 8px);box-sizing:border-box;font-size:clamp(9px,1vw,12px);line-height:1.2;padding:2px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.camera .camera-status{left:4px;top:4px;max-width:calc(100% - 8px);box-sizing:border-box;font-size:clamp(9px,1vw,12px);line-height:1.2;padding:2px 5px;overflow-wrap:anywhere}.wall-camera-quality{display:none!important}

/* Shared viewport constraints for dashboard dialogs and Studio. */
dialog[open]{box-sizing:border-box;min-width:0;min-height:0;max-width:calc(100% - 16px);max-height:calc(100% - 16px);max-inline-size:calc(100vw - 16px);max-block-size:calc(100vh - 16px);max-inline-size:calc(100dvw - 16px);max-block-size:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain}
.stage dialog.wall-detail[open]{max-width:100%;max-height:100%;max-inline-size:100%;max-block-size:100%;box-sizing:border-box}
dialog[open]>*{min-width:0;max-width:100%;box-sizing:border-box}
dialog[open] header{position:sticky;top:0;z-index:5;flex-wrap:wrap;gap:6px;max-width:100%;box-sizing:border-box}
dialog[open] header>*{min-width:0;max-width:100%}
dialog[open] :is(h1,h2,h3,p,label,small,td,th){overflow-wrap:anywhere}
dialog[open] :is(img,video,canvas,svg,iframe,input,select,textarea){max-width:100%;box-sizing:border-box}
dialog[open] :is(img,video){object-fit:contain}
dialog[open] .wall-view-body{min-width:0;min-height:0;overflow:visible}
dialog[open] .tl-radar-full{position:absolute;inset:0;max-width:100%;max-height:100%;box-sizing:border-box}
.editor{min-width:0;max-width:100%;max-height:100%;box-sizing:border-box;overflow:auto}
.editor :is(input,select,textarea,fieldset){min-width:0;max-width:100%;box-sizing:border-box}
@media(max-width:600px),(max-height:480px){
 dialog[open]{padding:8px}
 dialog[open] header h2{font-size:clamp(16px,3vw,22px);margin:0}
 dialog[open] .wall-button{white-space:normal;max-width:100%}
 dialog[open] .wall-weather-grid{grid-template-columns:minmax(0,1fr)}
 dialog[open] .wall-weather-rain,dialog[open] .wall-weather-hours{grid-column:1/-1;grid-row:auto}
 dialog[open] .tl-radar-viewport{min-height:100px}
 dialog[open] .tl-radar-layer img{max-height:45vh;max-height:45dvh}
}

/* Adapt to actual panel width, not the browser viewport. */
.stage{container-type:inline-size}
dialog[open]{overflow-x:hidden}
dialog[open] [hidden]{display:none!important}
dialog[open] header>h2{flex:1 1 160px;min-width:0}
dialog[open] header button{flex-shrink:0;white-space:normal}
dialog[open] .wall-view-body>div{min-width:0;max-width:100%}
dialog[open] .wall-weather-grid>*{min-width:0}
dialog[open] .wall-rewind-timeline>*{min-width:0;max-width:100%}
dialog[open] .wall-rewind-timeline output{overflow-wrap:anywhere}
dialog[open] .wall-gallery-split>*{min-width:0;max-width:100%}
dialog[open] .wall-clip-buttons{display:flex;flex-wrap:wrap;gap:4px}
@container(max-width:720px){
 .wall-detail .wall-weather-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .wall-detail .wall-weather-rain,.wall-detail .wall-weather-hours{grid-column:1/-1;grid-row:auto}
 .wall-detail .wall-weather-week .wall-days{grid-template-columns:repeat(auto-fit,minmax(86px,1fr))}
 .wall-detail.media-gallery .media-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .wall-detail .wall-gallery-split{display:flex;flex-direction:column}
}
@container(max-width:440px){
 .wall-detail .wall-weather-grid,.wall-detail .wall-price-grid,.wall-detail .wall-agenda,.wall-detail .wall-rewind-timeline{grid-template-columns:minmax(0,1fr)}
 .wall-detail .wall-weather-rain,.wall-detail .wall-weather-hours{grid-column:1/-1;grid-row:auto}
 .wall-detail .wall-rewind-player{width:100%;margin-inline:0}
 .wall-detail .wall-rewind-speeds{justify-content:flex-start}
}
:host([data-compact="true"]) .wall-detail .wall-weather-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
:host([data-compact="true"]) .wall-detail .wall-weather-rain,:host([data-compact="true"]) .wall-detail .wall-weather-hours{grid-column:1/-1;grid-row:auto}
:host([data-compact="true"]) .wall-detail .wall-weather-week .wall-days{grid-template-columns:repeat(auto-fit,minmax(86px,1fr))}
:host([data-compact="true"]) .wall-detail.media-gallery .media-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
:host([data-compact="true"]) .wall-detail .wall-gallery-split{display:flex;flex-direction:column}
:host([data-tiny="true"]) .wall-detail .wall-weather-grid,:host([data-tiny="true"]) .wall-detail .wall-price-grid,:host([data-tiny="true"]) .wall-detail .wall-agenda,:host([data-tiny="true"]) .wall-detail .wall-rewind-timeline{grid-template-columns:minmax(0,1fr)}
:host([data-tiny="true"]) .wall-detail .wall-weather-rain,:host([data-tiny="true"]) .wall-detail .wall-weather-hours{grid-column:1/-1;grid-row:auto}
:host([data-tiny="true"]) .wall-detail .wall-rewind-player{width:100%;margin-inline:0}
:host([data-tiny="true"]) .wall-detail .wall-rewind-speeds{justify-content:flex-start}

/* Final bounds for compact panels and independently scrolling data regions. */
dialog[open] .wall-panel,dialog[open] .wall-shop-main,dialog[open] .wall-agenda-scroll,dialog[open] .wall-weather-hours-scroll{min-width:0;max-width:100%;box-sizing:border-box}
dialog[open] .wall-weather-hours-scroll,dialog[open] .wall-agenda-scroll{overflow:auto;overscroll-behavior:contain}
dialog[open] .wall-tabs,dialog[open] .wall-agenda-tools,dialog[open] .wall-rewind-speeds,dialog[open] .tl-radar-controls{flex-wrap:wrap;min-width:0}
dialog[open] .wall-button,dialog[open] button{max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
dialog[open] .wall-rewind-player video{max-width:100%;min-height:0}
dialog[open] .wall-offer-row>*{min-width:0}
dialog[open] .wall-offer-row b{white-space:normal}
dialog[open] .wall-chart-column small{text-overflow:ellipsis}
.editor button{max-width:100%;white-space:normal;overflow-wrap:anywhere;box-sizing:border-box}
.board .ha-widget{min-width:0;min-height:0;box-sizing:border-box}
.board .ha-widget .widget-title{min-width:0;overflow:hidden;text-overflow:ellipsis}
.board .wall-camera-inset .camera-display-name{max-width:calc(100% - 8px);font-size:clamp(9px,1vw,12px);padding:2px 5px}
:host([data-tiny="true"]) .wall-detail .wall-weather-summary,:host([data-tiny="true"]) .wall-detail .wall-headlines{grid-template-columns:minmax(0,1fr)}
:host([data-tiny="true"]) .wall-detail.media-gallery .media-grid{grid-template-columns:minmax(0,1fr)}
:host([data-compact="true"]) .wall-rewind-open .wall-camera-inset{visibility:hidden!important}
@media(max-height:480px){dialog[open] header{position:relative}dialog[open] .wall-rewind-player video{max-height:42vh}}
</style><div class="board"><div class="stage"><div class="camera" id="c0"><video autoplay muted playsinline></video><div class="camera-status"></div><span class="camera-display-name"></span><div class="camera-metrics" hidden></div></div><div class="camera" id="c1"><video autoplay muted playsinline></video><div class="camera-status"></div><span class="camera-display-name"></span><div class="camera-metrics" hidden></div></div></div><div class="ticker"><b>NYHEDER</b><button id="news-calendar" title="Tiny Calendar" aria-label="Tiny Calendar">▦</button><div class="track"><div class="news"></div></div><div class="date"></div></div></div><div class="tools"><button id="full" aria-label="Fuldskærm">⛶</button><button id="schedule-override" type="button" hidden></button><button id="edit" type="button">⚙ Studio</button></div><output class="studio-opening" role="status"></output>`;const q=s=>this.shadowRoot.querySelector(s);q("#news-calendar").onclick=()=>this.newsArchive();[0,1].forEach(i=>q("#c"+i).onclick=()=>{if(this.cfg.elementSettings?.["c"+i]?.fullscreen!==false)this.focus("c"+i)});q(".ticker b").onclick=()=>this.showNews(this.newsItems||[]);
this.boardSwitch=null;
if(this.panelView&&!this.previewMode&&!this.studioRequested){
  this.boardSwitch=boardSwitchControls(document,{
    state:()=>({
      rows:manualBoardChoices(this.boardModel),active:this.activeProfile||"",
      manual:!!this.manualBoardProfile,locked:this.displayConnection?.editing!==false,
      available:this.ready&&this.cfg.kiosk!=="yes"&&!this.shadowRoot.querySelector(".editor"),
    }),
    onSelect:name=>this.chooseBoard(name),
  });
  q(".tools").insertBefore(this.mediaButton(),q("#edit"));
  q(".tools").insertBefore(this.boardSwitch.root,q("#edit"));
}
this.updateToolbar();q("#edit").onclick=()=>this.openStudio();q("#schedule-override").onclick=()=>{
  this.scheduleOverride=this.scheduleOverride>Date.now()?0:Date.now()+900000;
  this.syncSchedules();this.layout();
};q("#full").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await this.requestFullscreen()}catch{q("#full").textContent="Ikke tilgængelig"}};q(".news").style.animationDuration=Math.max(10,Math.min(300,Number(this.cfg.newsSpeed)||60))+"s";q(".news").textContent=this.cfg.news||"Tiny LiveBoard · Nyhedskilde ikke konfigureret";this.cameras=[0,1].map(i=>{
  if(!this.previewMode&&!this.studioRequested)return this.connectCamera(i);
  q("#c"+i+" .camera-status").textContent=this._hass.states[this.cfg["camera"+i]]?.attributes?.friendly_name||"Kamera "+(i+1);
  return {ratio:this.previewRatios?.[i]||16/9,close(){}};
});this.observer=new ResizeObserver(()=>{this.layout();this.updateTickerSpeed();if(this.ready){this.displayConnection?.measure();if(!this.previewMode&&!this.shadowRoot.querySelector(".editor")&&!this.profileOverride&&new URLSearchParams(location.search).get("auto_profile")==="1"&&this.activeProfile!==this.profileName){void this.syncConfig()}}});this.observer.observe(this);this.observer.observe(q(".stage"));this.renderWidgets();this.layout();this.updateTickerSpeed();this.refresh();
if(!this.previewMode){
  installDebugPanel(q(".board"),frontendVersion,()=>this.watchCameraDiagnostics());
  this.watchCameraDiagnostics();
}
if(this.previewMode){
  q(".board").setAttribute("aria-hidden",String(!this.previewInteractive));
  q(".board").classList.add("preview-board");

  this.renderNews([],this.cfg.news||"Henter nyheder…");
  void this.updateNews();
}else if(!this.studioRequested){
  this.updateNews();
}}
positionWidget(el,box){
  Object.assign(el.style,{
    left:Math.max(0,Math.min(100-box.w,box.x))+"%",
    top:Math.max(0,Math.min(100-box.h,box.y))+"%",
    width:Math.max(3,Math.min(100-box.x,box.w))+"%",
    height:Math.max(3,Math.min(100-box.y,box.h))+"%",
    zIndex:String(Math.max(0,Math.min(29,box.z)))
  });
}
updateWidgets(oldWidgets,widgets){
  const content=rows=>(Array.isArray(rows)?rows:[]).map(row=>{
    if(!row)return row;
    const {x,y,w,h,z,schedule,hidden,locked,design ,...rest}=row;
    return rest;
  });
  if(JSON.stringify(content(oldWidgets))===JSON.stringify(content(widgets))){
    for(const el of this.shadowRoot.querySelectorAll(".ha-widget")){
      const box=widgets[Number(el.dataset.widgetIndex)];
      if(box){
        this.positionWidget(el,box);
        if(JSON.stringify(box.design)!==JSON.stringify(oldWidgets[Number(el.dataset.widgetIndex)]?.design)){
          applyElementDesign(el,box,el.querySelector(".widget-content"));
          if(box.kind==="news"){el.newsRendered=null;this.renderContentWidget(el,box)}
        }
      }
    }
  }else{

    this.destroyMorningCards();
    this.shadowRoot.querySelectorAll(".ha-widget").forEach(el=>el.remove());
    this.renderWidgets();
  }
}
renderWidgets(){const stage=this.shadowRoot.querySelector(".stage");for(const [index,v] of (Array.isArray(this.cfg.widgets)?this.cfg.widgets:[]).slice(0,22).entries()){if(!v||!widgetConfigured(v)||!["x","y","w","h","z"].every(k=>Number.isFinite(v[k])))continue;const el=document.createElement("div");el.className="ha-widget";el.dataset.widgetIndex=String(index);el.dataset.entity=v.entity||"";el.dataset.title=v.title||"";el.dataset.kind=["state","toggle","button","brightness","temperature","history","gauge","lovelace","news","clock","calendar","text","image",...WALL_KINDS].includes(v.kind)?v.kind:"state";el.style.cssText="position:absolute;overflow:hidden;box-sizing:border-box;border-radius:12px;background:var(--tl-surface);padding:12px;display:flex;flex-direction:column;justify-content:center;gap:6px";this.positionWidget(el,v);if(/^#[0-9a-f]{6}$/i.test(v.color||""))el.style.background=v.color;if(["lovelace","news","clock","calendar","text","image",...WALL_KINDS].includes(el.dataset.kind)){
  el.classList.add("widget-card");
  if(["calendar","wall-weather","wall-prices"].includes(v.kind)&&this.cfg.widgets.some(w=>w?.kind==="wall-morning-controls"&&!w.hidden&&!w.removed))
    el.dataset.morningSummary="";
  el.style.padding="0";
  if(v.title&&!["news","wall-morning-controls"].includes(v.kind)){
    const heading=document.createElement("small");
    heading.className="widget-title";
    const icons={"wall-weather":"weather-partly-cloudy","wall-radar":"radar","calendar":"calendar-month-outline",
      "wall-prices":"power-plug-outline","wall-offers":"basket-outline"};
    if(icons[v.kind]){
      const icon=document.createElement("ha-icon");
      icon.className="wall-card-icon";icon.setAttribute("icon","mdi:"+icons[v.kind]);icon.setAttribute("aria-hidden","true");
      heading.append(icon);
    }
    heading.append(document.createTextNode(v.title));
    el.classList.add("widget-titled");
    el.append(heading);
  }
  const content=document.createElement("div");
  content.className="widget-content";
  el.append(content);
  this.addWidgetFullscreen(el,v,index);
  applyElementDesign(el,v,content);
  stage.append(el);
  if(v.kind==="lovelace")this.mountLovelace(content,v.card);
  else this.renderContentWidget(el,v);
  continue
}const heading=document.createElement("small"),value=document.createElement("strong"),glyph=document.createElement("ha-icon");glyph.setAttribute("aria-hidden","true");heading.append(glyph,document.createElement("span"));el.append(heading,value);if(el.dataset.kind==="history"){const chart=document.createElement("div");chart.className="widget-history";chart.textContent="Henter historik…";el.append(chart);el.dataset.hours=String([1,6,12,24,48,168].includes(Number(v.hours))?Number(v.hours):24)}else if(el.dataset.kind==="gauge"){const meter=document.createElement("meter");meter.style.width="100%";meter.min=Number.isFinite(Number(v.min))?Number(v.min):0;meter.max=Number(v.max)>meter.min?Number(v.max):meter.min+100;el.append(meter)}else if(["brightness","temperature"].includes(el.dataset.kind)){const slider=document.createElement("input"),label=document.createElement("output");slider.type="range";slider.setAttribute("aria-label",el.dataset.kind==="brightness"?"Lysstyrke":"Ønsket temperatur");slider.oninput=()=>{label.textContent=slider.value+(el.dataset.kind==="brightness"?" %":"°")};slider.onchange=async()=>{const st=this._hass.states[v.entity],n=Number(slider.value),light=el.dataset.kind==="brightness";if(!st||["unavailable","unknown"].includes(st.state)||!Number.isFinite(n)||!(light?v.entity.startsWith("light."):v.entity.startsWith("climate.")))return;slider.dataset.busy="1";slider.disabled=true;try{await this._hass.callService(light?"light":"climate",light?(n===0?"turn_off":"turn_on"):"set_temperature",{entity_id:v.entity,...(light?(n===0?{}:{brightness_pct:n}):{temperature:n})});slider.title=""}catch{slider.title="Handlingen mislykkedes";label.textContent="Fejl ved ændring"}finally{delete slider.dataset.busy;slider.disabled=false}};el.append(slider,label)}else if(el.dataset.kind!=="state"){const button=document.createElement("button");button.textContent=el.dataset.kind==="toggle"?"Skift tilstand":"Aktivér";button.onclick=async()=>{const domain=v.entity.split(".")[0],service=el.dataset.kind==="toggle"&&["light","switch","fan","input_boolean"].includes(domain)?"toggle":el.dataset.kind==="button"&&["button","input_button"].includes(domain)?"press":null;if(!service)return;button.disabled=true;try{await this._hass.callService(domain,service,{entity_id:v.entity});button.title=""}catch{button.title="Handlingen mislykkedes";button.textContent="Prøv igen"}finally{button.disabled=false}};el.append(button)}this.addWidgetFullscreen(el,v,index);applyElementDesign(el,v);stage.append(el)}}

destroyMorningCards(){
  for(const body of this.shadowRoot?.querySelectorAll(".morning-card-host,.tl-radar-card")||[]){
    body.radarCard?.destroy();
    body.radarCard=null;
    body.morningCard?.destroy();
    body.morningCard=null;
  }
}
updateMorningControls(el,widget){
  const body=el.querySelector(".widget-content");
  body.classList.add("morning-card-host");
  const title=widget.title||"Smart Home – Hurtigbetjening";
  if(body.morningControlsTitle!==title){
    body.morningCard?.destroy();
    body.morningControlsTitle=title;
    body.morningCard=mountMorningControls(body,title);
  }
  const allow=()=>this.previewMode!==true&&!this.studioRequested&&this.mode==="normal"&&
    this._hass?.connection?.connected===true&&typeof this._hass.callService==="function"&&el.isConnected&&!el.hidden&&
    !this.shadowRoot.querySelector(".editor")&&this.scheduledVisible(widget)&&
    this.cfg.widgets?.[Number(el.dataset.widgetIndex)]===widget;
  const widgets=[...new Set(widget.wallDevices||[])].slice(0,8).filter(entity=>{
    return /^(?:light|switch|fan|input_boolean|button|input_button|sensor|climate|media_player|cover|alarm_control_panel)\.[a-z0-9_]{1,120}$/.test(entity)&&
      !!this._hass?.states?.[entity];
  }).map(entity=>({entity,kind:/^(light|switch|fan|input_boolean)\./.test(entity)?"toggle":
    /^(button|input_button)\./.test(entity)?"button":"state"}));
  const controlsHass={states:this._hass?.states||{},services:this._hass?.services||{},
    callService:async(...args)=>{
      if(!allow())throw Error("Control no longer available");
      const item=widgets.find(row=>row.entity===args[2]?.entity_id);
      const allowed=quickAction(item,this._hass,false);
      if(!allowed||allowed[0]!==args[0]||allowed[1]!==args[1])throw Error("Control no longer available");
      return this._hass.callService(...allowed);
    }};
  body.morningCard.update({widgets,hass:controlsHass,preview:!allow()});
}
updateRadarCard(el){
  const body=el.querySelector(".widget-content");
  if(el.hidden&&!body.radarCard)return;
  body.radarCard??=mountRadarCard(body);
  void body.radarCard.update(this._hass,this.newsProfileName(),this._hass?.config?.time_zone||"UTC",!el.hidden&&this.mode==="normal");
}
renderContentWidget(el,widget){
  const body=el.querySelector(".widget-content");
  if(widget.kind==="wall-time-profiles"){paintTimeProfiles(body,this);return}
  if(widget.kind==="wall-morning-controls"){this.updateMorningControls(el,widget);return}
  if(widget.kind==="wall-radar"){this.updateRadarCard(el);return}
  if(WALL_KINDS.includes(widget.kind)){
    if(widget.kind==="wall-status"){
      body.classList.add("wall-status-content");
      if(this.cfg.widgets?.some(w=>w.kind==="wall-time-profiles"&&!w.hidden&&!w.removed))
        body.classList.add("wall-status-with-profiles");
    }
    const configured=this.wallWidget(widget);
    body.wallData=this.wallTileKey(configured);
    paintWallTile(body,this,configured);return;
  }
  if(widget.kind==="news"){this.renderNewsWidget(el,widget);return}
  if(widget.kind==="clock"){this.refreshWidgetClock(body,widget);return}
  if(widget.kind==="text"){body.classList.add("widget-text");body.textContent=widget.text||"";return}
  if(widget.kind==="calendar"){
    const button=document.createElement("button");button.textContent="Åbn kalender";
    button.onclick=()=>openWallView(this,"calendar",widget);
    button.className="wall-agenda-open";
    const list=document.createElement("div");list.className="widget-agenda";
    const busy=document.createElement("small");busy.className="tl-google-busy";busy.hidden=true;
    if(el.hasAttribute("data-morning-summary")){
      const date=document.createElement("small");
      date.className="agenda-date";date.setAttribute("aria-hidden","true");body.append(date);
      const full=el.querySelector(".widget-fullscreen");
      if(full){full.setAttribute("aria-label","Åbn kalender");full.title="Åbn kalender"}
      else body.append(button);
    }else body.append(button);
    body.append(busy,list);return;
  }
  if(widget.kind==="image"&&(widget.frameImages?.trim()||widget.frameImages!==undefined&&!widget.imageUrl)){
    mountFrame(body,widget);return;
  }
  try{
    const url=new URL(widget.imageUrl,location.origin);
    if(!widget.imageUrl||url.username||url.password||url.protocol!=="https:"&&url.origin!==location.origin)throw Error();
    const image=document.createElement("img");
    image.className="widget-image";image.alt=widget.title||"Billede";
    image.loading="lazy";image.referrerPolicy="no-referrer";
    image.style.objectFit=widget.imageFit==="cover"?"cover":"contain";
    image.onerror=()=>{body.textContent="Billedet kunne ikke indlæses"};
    image.src=url.href;body.append(image);
  }catch{body.textContent="Vælg en billedadresse i Studio"}
}

refreshWidgetClock(body,widget){
  const morning=!widget.title&&this.cfg.widgets?.some(w=>w.kind==="wall-morning-controls");
  return refreshWidgetClock(body,widget,this._hass,morning);
}
refreshNewsClock(box,widget){return refreshNewsClock(box,widget,this._hass)}

renderNewsWidget(el,widget,items=widget.newsFeeds?.length?EMPTY_NEWS:this.newsItems||EMPTY_NEWS,status=widget.newsFeeds?.length?"":this.newsMessage){
  const {x,y,w,h,z,...options}=widget;
  const visible=this.cfg.widgets||[];
  const morningBars=visible.some(w=>w?.kind==="wall-status"&&w.wallNavigation===true&&!w.hidden&&!w.removed);
  const mist=visible.some(w=>w?.kind==="wall-time-profiles"&&!w.hidden&&!w.removed);
  const morningFooter=widget.morningNews!==true&&y+h>=99.8&&(morningBars||mist);
  const zone=this._hass.config?.time_zone||"UTC";
  const weekLabel=morningFooter&&mist?weekNumber(dayKey(new Date(),zone)):null;
  const signature=JSON.stringify([options,this.cfg.news,status,this.previewMode,this.studioRequested,
    visible.some(item=>item.kind==="wall-status"),morningFooter,weekLabel,zone]);
  if(el.newsRendered===signature&&el.newsRenderedItems===items)return;
  el.newsRendered=signature;el.newsRenderedItems=items;
  const body=el.querySelector(".widget-content");
  if(widget.morningNews===true){
    el.dataset.newsView="morning";
    body.classList.remove("news-widget","morning-news-footer");
    body.classList.add("morning-card-host");
    body.morningCard??=mountMorningNews(body);
    el.openMorningArticle??=(article)=>{
      const list=el.newsRenderedItems||EMPTY_NEWS,index=list.indexOf(article);
      const entry=this.cfg.widgets?.[Number(el.dataset.widgetIndex)];
      if(index<0||this.previewMode||this.studioRequested||!el.isConnected||el.hidden||!entry||
         !this.scheduledVisible(entry)||this.shadowRoot.querySelector(".editor"))return;
      this.showNews(list,index);
    };
    body.morningCard.update({items,openArticle:this.previewMode||this.studioRequested?null:el.openMorningArticle,
      zone:this._hass.config?.time_zone||"UTC"});
    return;
  }
  body.classList.add("news-widget");
  body.classList.toggle("morning-news-footer",morningFooter);
  const track=document.createElement("div");
  track.className="widget-news-track";
  if(widget.newsDirection==="none"||(morningFooter&&items.length<=1))track.classList.add("news-static");
  else{
    track.style.animationName=morningFooter&&widget.newsDirection!=="right"?"morning-news-scroll":"widget-news-scroll";
    track.style.animationDirection=widget.newsDirection==="right"?"reverse":"normal";
    const seconds=Math.max(10,Math.min(300,Number(widget.newsSpeed)||60));track.style.animationDuration=Math.max(seconds,items.length*4,track.scrollWidth/Math.max(15,Math.min(90,3600/seconds)))+"s";requestAnimationFrame(()=>{if(track.isConnected)track.style.animationDuration=Math.max(seconds,items.length*4,track.scrollWidth/Math.max(15,Math.min(90,3600/seconds)))+"s"});
  }
  const date=new Intl.DateTimeFormat("da-DK",{timeZone:zone,dateStyle:"short",timeStyle:"short"});
  const line=(key,value)=>{
    const span=document.createElement("span");
    span.textContent=value;
    const d=widget.design||{};
    if(d[key+"Color"]&&CSS.supports("color",d[key+"Color"]))span.style.color=d[key+"Color"];
    if(d[key+"Size"])span.style.fontSize=d[key+"Size"]+"px";
    return span;
  };
  items.slice(0,30).forEach((item,index)=>{
    const button=document.createElement("button");button.className="widget-news-item";
    button.setAttribute("aria-label",item.title);button.title=item.title;
    if(index&&widget.design?.dividers)button.style.borderInlineStart="1px solid currentColor";
    if(widget.newsIcon!==false){
      const badge=this.newsBadge(item,widget.newsName===true,widget.newsName===true);
      if(widget.design?.sourceColor)badge.style.color=widget.design.sourceColor;
      if(widget.design?.sourceSize)badge.style.fontSize=widget.design.sourceSize+"px";
      button.append(badge);
    }else if(widget.newsName)button.append(line("source",item.publisher||item.source));
    if(widget.newsHeadline!==false)button.append(line("headline",item.title));
    if(widget.newsDescription&&item.body)button.append(line("description",item.body.slice(0,250)));
    if(widget.newsDate&&Number.isFinite(item.published))button.append(line("timestamp",date.format(new Date(item.published*1000))));
    if(!button.textContent&&widget.newsIcon===false)button.append(line("headline","Åbn"));
    button.onclick=()=>this.showNews(items,index);
    track.append(button);
  });
  if(!items.length)track.textContent=status||this.cfg.news||"Ingen nyheder tilgængelige";
  if(status)body.title=status;else body.removeAttribute("title");
  const header=document.createElement("div");header.className="widget-news-header";
  if(this.cfg.widgets?.some(item=>item.kind==="wall-status")){
    const open=document.createElement("button");
    open.type="button";open.className="wall-news-open";open.textContent="NYHEDER";
    open.onclick=()=>openWallView(this,"news",widget,items);
    header.append(open);
  }
  if(widget.newsClock!==false){
    const box=document.createElement("div"),clock=document.createElement("strong"),day=document.createElement("small");
    box.className="widget-news-clock";box.append(clock,day);
    const color=widget.design?.clockBackground;
    if(color&&CSS.supports("color",color))box.style.backgroundColor=color;
    this.refreshNewsClock(box,widget);
    header.append(box);
  }
  if(widget.newsCalendar){
    if(items.some(item=>item.breaking)){
      const breaking=document.createElement("strong");breaking.textContent="Breaking";
      breaking.style.color=this.cfg.breakingColor||"#ffda19";header.append(breaking);
    }
    const calendar=document.createElement("button");
    calendar.className="widget-news-calendar";calendar.textContent="▦";
    calendar.setAttribute("aria-label","Tiny Calendar");calendar.title="Tiny Calendar";
    calendar.onclick=()=>this.newsArchive();
    header.append(calendar);
  }
  if(morningFooter){
    const viewport=document.createElement("div"),meta=document.createElement("span");
    viewport.className="morning-news-window";meta.className="morning-news-meta";
    viewport.append(track);
    if(weekLabel!=null){
      const week=document.createElement("span");
      week.textContent="Uge "+weekLabel;
      meta.append(week);
    }
    const newest=items.slice(0,30).reduce((max,item)=>Number.isFinite(item.published)&&item.published>max?item.published:max,0);
    if(newest&&Number.isFinite(new Date(newest*1000).getTime())){
      const time=document.createElement("time");
      time.className="morning-news-latest";time.dateTime=new Date(newest*1000).toISOString();
      time.textContent="Nyeste · "+new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit",timeZone:zone}).format(newest*1000);
      time.title="Seneste viste artikels publiceringstidspunkt";meta.append(time);
    }
    body.replaceChildren(header,viewport);
    if(meta.childElementCount)body.append(meta);
  }else body.replaceChildren(header,track);
  this.debug("news_widget_render",items.length?"rendered":"empty",{articles:Math.min(items.length,30)});
}

async refreshNewsWidgets(){
  this.widgetNewsCache??=new Map();
  const active=new Set();
  const profile=this.newsProfileName();
  for(const el of this.shadowRoot.querySelectorAll('.ha-widget[data-kind="news"]')){
    if(el.hidden)continue;
    const widget=this.cfg.widgets[Number(el.dataset.widgetIndex)];
    const clock=el.querySelector(".widget-news-clock");if(clock)this.refreshNewsClock(clock,widget);
    if(!widget.newsFeeds?.length){this.renderNewsWidget(el,widget);continue}
    const key=JSON.stringify([profile,[...widget.newsFeeds].sort()]);
    active.add(key);
    let entry=this.widgetNewsCache.get(key);
    if(!entry){
      entry={attempt:0,items:[],status:"Henter nyheder…"};this.widgetNewsCache.set(key,entry);
    }
    this.renderNewsWidget(el,widget,entry.items,entry.status);
    if(Date.now()-entry.attempt<60000||entry.pending)continue;
    entry.attempt=Date.now();
    entry.pending=this._hass.callWS({type:"tiny_liveboard/news",profile,feeds:widget.newsFeeds})
      .then(result=>{recordNews(this.debugSurface,"news_widget",result);entry.items=Array.isArray(result.items)?result.items:[];entry.status=this.newsFailures(result.status)})
      .catch(error=>{this.debug("news_widget",errorKind(error));entry.status="Nyhedsforbindelsen er utilgængelig"})
      .finally(()=>{entry.pending=null;if(el.isConnected&&profile===this.newsProfileName())this.refreshNewsWidgets()});
  }
  for(const [key,entry] of this.widgetNewsCache)if(!active.has(key)&&!entry.pending)this.widgetNewsCache.delete(key);
}

scheduleSlot(){
  const key=Math.floor(Date.now()/60000),zone=this._hass.config?.time_zone||"UTC";
  if(this.scheduleMinute!==key||this.scheduleZone!==zone){
    this.scheduleMinute=key;this.scheduleZone=zone;this.currentSlot=localSlot(zone);
  }
  return this.currentSlot;
}

scheduledVisible(widget){
  if(widget?.hidden)return false;
  if(this.scheduleOverride>Date.now())return true;
  return elementVisible(widget,this.scheduleSlot());
}

mainVisible(id){
  return !this.cfg.elementSettings?.[id]?.removed&&this.cfg.visibility?.[id]!==false&&this.scheduledVisible(this.cfg.elementSettings?.[id]);
}

syncSchedules(){
  if(!this.ready||this.previewMode||this.studioRequested)return;
  this.scheduleSlot();
  const visible=["c0","c1"].map(id=>this.mainVisible(id));
  const signature=JSON.stringify([visible,(this.cfg.widgets||[]).map(item=>this.scheduledVisible(item))]);
  if(this.scheduleSignature===signature)return;
  const before=this.scheduledMain;
  this.scheduledMain=visible;this.scheduleSignature=signature;
  for(const [i,id] of ["c0","c1"].entries()){
    if(before&&before[i]!==visible[i]&&this.cameras[i]?.enabled!==visible[i]){
      this.cameras[i].close();this.cameras[i]=this.connectCamera(i);
    }
  }
  if(this.mode!=="normal"){
    if(this.mode.startsWith("widget:")){
      const widget=this.cfg.widgets?.[Number(this.mode.slice(7))];
      if(!widget||!this.scheduledVisible(widget))this.mode="normal";
    }else if(!this.mainVisible(this.mode))this.mode="normal";
  }
  this.layout();
}

invalidateGoogleBusy(){this.googleScreenReader?.reset()}
refreshGoogleBusy(){
  if(!this.googleScreenReader){
    const paint=text=>{
      for(const node of this.shadowRoot?.querySelectorAll(".tl-google-busy")||[]){
        const value=node.closest(".ha-widget")?.hidden?"":text;
        if(node.textContent!==value)node.textContent=value;
        node.hidden=!value;
      }
    };
    this.googleScreenReader=googleScreenReader({paint,scope:()=>{
      const hass=this._hass, connection=this.displayConnection;
      const board=liveboardId(this.baseConfig||{},this.activeProfile||"");
      if(!this.ready||!this.panelView||!this.isConnected||this.previewMode||this.studioRequested||
          this.studioOpening||document.hidden||hass?.user?.is_admin!==true||
          connection?.editing!==false||!connection.stop||connection.closed||connection.profileSwitch||
          connection.connection!==hass.connection||hass.connection?.connected===false||
          this.shadowRoot?.querySelector(".editor")||
          !this.shadowRoot?.querySelector('.ha-widget:not([hidden]) .tl-google-busy'))return null;
      return {device:connection.device,board,user:hass.user.id,socket:hass.connection,generation:connection.generation,
        zone:hass.config?.time_zone||"UTC",call:msg=>hass.callWS(msg)};
    }});
  }
  this.googleScreenReader.tick();
}

refreshAgendaWidgets(){
  const nodes=[...this.shadowRoot.querySelectorAll('.ha-widget[data-kind="calendar"]:not([hidden]) .widget-agenda')];
  if(!nodes.length)return;
  const now=Date.now(),profile=(this.previewMode?this.previewProfile:this.activeProfile)||"";
  if(this.agendaState?.profile!==profile)this.agendaState={profile,attempt:0};
  const state=this.agendaState;
  const zone=this._hass.config?.time_zone||"UTC";

  for(const node of nodes){
    const agendaVersion=(state.version||0)+":"+Math.floor(now/60000);
    if(node.agendaVersion===agendaVersion&&node.childNodes.length)continue;
    node.agendaVersion=agendaVersion;
    node.replaceChildren();
    const today=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
    node.dataset.agendaDate=today;
    const upcoming=(state.items||[]).filter(item=>item.until*1000>now).sort((a,b)=>a.when-b.when);
    const todayItems=upcoming.filter(item=>item.startDay<=today&&(item.endDay||item.startDay)>=today);
    const morning=node.closest("[data-morning-summary]");
    if(morning){
      const label=morning.querySelector(".agenda-date");
      if(label)label.textContent=new Intl.DateTimeFormat("da-DK",{timeZone:zone,weekday:"short",day:"numeric",month:"short"}).format(new Date(now));
    }
    if(state.items&&(!morning||!upcoming.length)){
      const summary=document.createElement("small");summary.className="agenda-summary";
      summary.textContent="I dag · "+todayItems.length+" "+(todayItems.length===1?"kommende eller igangværende aftale":"kommende eller igangværende aftaler");
      node.append(summary);
    }
    if(this.wallLayout&&!morning){
      const next=upcoming.find(item=>!item.allDay&&item.when*1000>=now);
      if(next){
        const badge=document.createElement("strong");
        badge.className="wall-agenda-next";
        const minutes=Math.ceil((next.when*1000-now)/60000);
        const timing=minutes<60?"om "+minutes+" min.":new Date(next.when*1000).toLocaleString("da-DK",{timeZone:zone,dateStyle:"short",timeStyle:"short"});
        badge.textContent="Næste · "+next.title+" · "+timing;
        node.append(badge);
      }
    }
    for(const item of upcoming.slice(0,this.wallLayout?4:12)){
      const row=document.createElement("div");
      const ongoing=!item.allDay&&item.when*1000<=now;
      const timing=item.allDay?(item.startDay<=today?"Hele dagen":item.startDay+" · Hele dagen"):ongoing?"I gang":Number.isFinite(item.when)?new Date(item.when*1000).toLocaleString("da-DK",{timeZone:zone,...(item.startDay===today?{timeStyle:"short"}:{dateStyle:"short",timeStyle:"short"})}):"";
      if(morning){
        const time=document.createElement("time"),title=document.createElement("span");
        time.textContent=timing;title.textContent=item.title;
        const start=new Date(item.when*1000);
        if(Number.isFinite(start.getTime()))time.dateTime=start.toISOString();
        row.append(time,title);
      }else row.textContent=timing+" · "+item.title;
      row.title=item.title;row.className="agenda-row";
      row.dataset.agendaGroup=todayItems.includes(item)?"today":"upcoming";
      row.dataset.agendaTime=timing;
      if(/^\d{4}-\d{2}-\d{2}$/.test(item.startDay||""))row.dataset.agendaDate=todayItems.includes(item)?today:item.startDay;
      node.append(row);
    }
    if(state.error&&state.items){const note=document.createElement("small");note.textContent="Kalenderdata kan være ufuldstændige eller forældede";node.append(note)}
    if(!node.childNodes.length)node.textContent=state.error?"Kalenderdata er utilgængelige":state.items?"Ingen begivenheder de næste syv dage":"Henter kalender…";
  }
  if(state.pending||now-state.attempt<300000)return;
  state.attempt=now;
  const dateFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});
  const start=dateFormat.format(new Date(now));
  const end=new Date(Date.parse(start+"T00:00:00Z")+7*86400000).toISOString().slice(0,10);
  state.pending=this._hass.callWS({type:"tiny_liveboard/calendar",profile,start,end}).then(result=>{
    state.error=result.unavailable;state.items=Array.isArray(result.items)?result.items:[];
    this.debug("calendar",state.error?"unavailable":state.items.length?"events":"empty",{events:state.items.length});
  }).catch(error=>{this.debug("calendar",errorKind(error));state.error=true}).finally(()=>{state.pending=null;state.version=now});
}

addWidgetFullscreen(el,widget,index){
  if(!widget.fullscreen||this.previewMode)return;
  const button=document.createElement("button");
  button.className="widget-fullscreen";
  button.textContent="⛶";
  button.setAttribute("aria-label","Udvid widget til fuld skærm");
  button.onclick=()=>{
    if(["calendar","wall-weather","wall-radar"].includes(widget.kind)||this.wallLayout&&["wall-prices","wall-offers"].includes(widget.kind))
      openWallView(this,widget.kind,this.wallWidget(widget));
    else this.focus("widget:"+index);
  };
  el.classList.add("widget-expandable");
  el.append(button);
}

updateTickerSpeed(){const news=this.shadowRoot?.querySelector(".news"),track=this.shadowRoot?.querySelector(".track");if(!news||!track)return;const seconds=Math.max(10,Math.min(300,Number(this.cfg.newsSpeed)||60));news.style.setProperty("--ticker-start",track.clientWidth+"px");news.style.animationDuration=Math.max(seconds,(news.scrollWidth+track.clientWidth)/Math.max(15,Math.min(90,3600/seconds)))+"s"}
newsBadge(item,showName=false,fallbackName=true){const source=item.publisher||item.source||"Nyheder",badge=document.createElement("span");badge.className="news-badge";badge.dataset.source=source;const domains={"DR":"dr.dk","TV 2":"tv2.dk","TV2 ØST":"tv2east.dk","P4 Sjælland":"dr.dk","Ekstra Bladet":"ekstrabladet.dk","B.T.":"bt.dk","Politiken":"politiken.dk","Berlingske":"berlingske.dk","Jyllands-Posten":"jyllands-posten.dk","Information":"information.dk","TV 2 Fyn":"tv2fyn.dk","TV 2 Nord":"tv2nord.dk","TV 2 Østjylland":"tv2ostjylland.dk","TV MIDTVEST":"tvmidtvest.dk","TV SYD":"tvsyd.dk","SN.dk":"sn.dk","Version2":"version2.dk","Ingeniøren":"ing.dk","Computerworld":"computerworld.dk","Recordere.dk":"recordere.dk","Videnskab.dk":"videnskab.dk","Politiet":"politi.dk","Via Ritzau":"via.ritzau.dk","BeredskabsInfo":"beredskabsinfo.dk","Danmarks Statistik":"dst.dk"};const domain=domains[source]||(source.startsWith("DR " )?"dr.dk":domains[item.source]);
const fallback=document.createElement("span");
fallback.textContent=source.slice(0,24);
if(domain){
  const img=document.createElement("img");
  img.className="news-source-icon";
  img.alt=source;
  img.title=source;
  img.referrerPolicy="no-referrer";
  img.onload=()=>{badge.replaceChildren(...(showName?[img,fallback]:[img]));if(badge.closest(".ticker")&&badge.isConnected)this.updateTickerSpeed()};
  img.onerror=()=>{badge.replaceChildren(...(fallbackName?[fallback]:[]));if(badge.closest(".ticker")&&badge.isConnected)this.updateTickerSpeed()};
  img.src="https://"+domain+"/favicon.ico";
}
if(fallbackName)badge.append(fallback);
return badge}
wallWidget(widget){
  if(!["wall-status","wall-weather"].includes(widget.kind)||widget.entity)return widget;
  // Keep the weather widget blank in automatic mode; its renderer also enables DMI.
  if(widget.kind==="wall-weather")return widget;
  return {...widget,entity:selectWeatherEntity(this._hass.states)};
}
wallTileKey(widget){
  const weather=widget.kind==="wall-weather";
  const minute=Math.floor(Date.now()/(weather?60000:300000));
  const ids=new Set([weather&&"sun.sun",weather?selectWeatherEntity(this._hass.states,widget.entity):widget.entity,widget.fuelEntity,widget.weatherWarning,widget.weatherSun,...Object.values(widget.offerSources||{}),...Object.entries(widget.design||{}).filter(([key])=>key.startsWith("weatherSensor_")).map(([,value])=>value)]);
  return JSON.stringify([minute,this.newsProfileName(),[...ids].filter(Boolean).map(id=>[id,this._hass.states[id]?.last_updated,weather&&this._hass.states[id]?.last_reported,weather&&this._hass.states[id]?.state])]);
}
showDashboardDialog(dialog){
  const stage=this.shadowRoot.querySelector(".stage");
  if(this.wallLayout&&stage){
    stage.querySelectorAll(".wall-detail").forEach(open=>{open.close();open.remove()});
    dialog.classList.add("wall-detail");
    stage.append(dialog);
    dialog.addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();dialog.close()}});
    dialog.show();
  }else{
    this.shadowRoot.append(dialog);
    dialog.showModal();
  }
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
}

showNews(items,index=0){if(!items.length)return;this.shadowRoot.querySelector(".news-article-reader")?.close();const dialog=document.createElement("dialog");dialog.className="news-reader news-article-reader";
let readingSize=18;
try{readingSize=Math.max(14,Math.min(36,Number(localStorage.getItem("tiny-liveboard-article-size"))||18))}catch{}
const setReadingSize=size=>{readingSize=size;dialog.style.setProperty("--tl-article-text",size+"px")};
setReadingSize(readingSize);
const track=this.shadowRoot.querySelector(".news");track.style.animationPlayState="paused";const paint=()=>{const item=items[index];dialog.replaceChildren();const header=document.createElement("header"),close=document.createElement("button");close.textContent="✕";close.title="Luk";close.setAttribute("aria-label","Luk");close.onclick=()=>dialog.close();const actions=document.createElement("div");actions.className="article-actions";
const button=(icon,label,action)=>{
  const control=document.createElement("button");
  control.type="button";control.textContent=icon;control.title=label;
  control.setAttribute("aria-label",label);control.onclick=action;
  return control;
};
const changeSize=delta=>{
  setReadingSize(Math.max(14,Math.min(36,readingSize+delta)));
  try{localStorage.setItem("tiny-liveboard-article-size",String(readingSize))}catch{}
};
actions.append(button("A−","Mindre tekst",()=>changeSize(-2)),button("A+","Større tekst",()=>changeSize(2)));
header.append(this.newsBadge(item),actions);const title=document.createElement("h2");title.textContent=item.title;const meta=document.createElement("small");meta.textContent=(item.publisher||item.source||"Nyheder")+(item.published?" · "+new Date(item.published*1000).toLocaleString("da-DK"):"");const image=document.createElement("img");image.className="news-article-image";image.alt="Artikelbillede";image.hidden=true;image.referrerPolicy="no-referrer";image.loading="lazy";image.onerror=()=>{image.hidden=true};const showImage=url=>{try{const u=new URL(url);if(u.protocol==="https:"&&!u.username&&!u.password){image.src=u.href;image.hidden=false}}catch{}};showImage(item.image);let original;const body=document.createElement("article");body.textContent=item.body&&item.body.trim()!==item.title?item.body:"Nyhedskilden har ikke leveret yderligere tekst i sit RSS-feed.";if(item.url&&!item.article_complete){this._hass.callWS({type:"tiny_liveboard/news_article",profile:this.activeProfile||"",url:item.url}).then(result=>{if(!body.isConnected)return;showImage(result.image);if(result.url&&original){original.href=result.url}const content=result.article||result.body;if(content&&content!==item.title&&content.length>(item.body||"").length){body.textContent=content;const note=document.createElement("small");note.textContent=result.article?"Artikeltekst fra kilden":"Offentlig artikelbeskrivelse · læs hele artiklen hos kilden";body.append(document.createElement("br"),note)} }).catch(()=>{})}const nav=document.createElement("footer");for(const [label,step] of [["← Forrige",-1],["Næste →",1]]){const b=document.createElement("button");b.textContent=label;b.disabled=index+step<0||index+step>=items.length;b.onclick=()=>{index+=step;paint();dialog.scrollTop=0};nav.append(b)}const archive=button("▦","Gemte nyheder",()=>{dialog.close();this.newsArchive()});actions.append(archive);if(item.url&&/^https?:\/\//i.test(item.url)){original=document.createElement("a");original.href=item.original_url||item.url;original.target="_blank";original.rel="noopener noreferrer";original.textContent="↗";original.title="Originalartikel";original.setAttribute("aria-label","Originalartikel");const save=button("☆","Gem nyhed",async()=>{try{await this._hass.callWS({type:"tiny_liveboard/news_archive",profile:this.activeProfile||"",action:"save",url:item.url});save.textContent="✓";save.title="Gemt";save.setAttribute("aria-label","Gemt")}catch(e){save.title=e.message||"Kunne ikke gemme";save.setAttribute("aria-label",save.title);save.textContent="!"}});actions.append(original,save,button("⇧","Del nyhed",()=>shareDialog(this.shadowRoot,this._hass,{title:item.title,url:item.original_url||item.url})));}actions.append(close);dialog.append(header,title,meta,image,body,nav)};dialog.addEventListener("close",()=>{track.style.animationPlayState="";dialog.remove()},{once:true});this.shadowRoot.append(dialog);paint();dialog.showModal()}
async newsArchive(){
const d=document.createElement("dialog");d.className="news-reader news-calendar";
const header=document.createElement("header"),title=document.createElement("h2"),close=document.createElement("button");title.textContent="Tiny Calendar";close.textContent="Luk";close.onclick=()=>d.close();header.append(title,close);
const nav=document.createElement("div"),prev=document.createElement("button"),next=document.createElement("button"),monthLabel=document.createElement("strong"),all=document.createElement("button");prev.textContent="←";next.textContent="→";all.textContent="Alle datoer";nav.className="calendar-nav";nav.append(prev,monthLabel,next,all);
const grid=document.createElement("div");grid.className="calendar-grid";const search=document.createElement("input");search.type="search";search.placeholder="Søg i gemte nyheder";const list=document.createElement("div");const filter=document.createElement("select");for(const [v,t] of [["","Alle hændelser"],["news","Nyheder"],["agenda","Kalenderaftaler"],["snapshots","Snapshots"],["recordings","Optagelser"],["motion","Bevægelse"]])filter.add(new Option(t,v));const camera=document.createElement("input");camera.placeholder="Filtrér kamera";const status=document.createElement("p");status.setAttribute("role","status");d.append(header,nav,grid,filter,camera,search,status,list);d.addEventListener("close",()=>d.remove(),{once:true});this.shadowRoot.append(d);d.showModal();
const ws=(action,url="")=>this._hass.callWS({type:"tiny_liveboard/news_archive",profile:this.activeProfile||"",action,url});let items=[], media=[], motion=[], agenda=[], selected="", allDates=false, request=0;
const zone=this._hass.config?.time_zone||"UTC";
const dateFormat=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});
const format=new Intl.DateTimeFormat("da-DK",{timeZone:zone,dateStyle:"medium",timeStyle:"short"});
const key=t=>{const parts=Object.fromEntries(dateFormat.formatToParts(t).map(p=>[p.type,p.value]));return parts.year+"-"+parts.month+"-"+parts.day};
const monthKey=()=>month.toISOString().slice(0,7);
let month=new Date(key(new Date()).slice(0,7)+"-01T00:00:00Z");
const daysFor=item=>item.startDay||key(new Date(item.when*1000));
const occurs=(item,day)=>daysFor(item)<=day&&(item.endDay||daysFor(item))>=day;
const permit=k=>this._hass.user?.is_admin||(String(this.cfg.captureUsers||"").split(",").map(x=>x.trim()).includes(this._hass.user?.id)&&this.cfg[k]==="yes");
const loadAgenda=async()=>{
  const id=++request;
  const start=month.toISOString().slice(0,10), end=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1)).toISOString().slice(0,10);
  status.textContent="";
  try {
    const result=await this._hass.callWS({type:"tiny_liveboard/calendar",profile:this.activeProfile||"",start,end});
    if(id!==request||!d.isConnected)return;
    agenda=(result.items||[]).map(event=>({...event,type:"agenda"}));
    status.textContent=result.unavailable?"En eller flere kalendere er utilgængelige":"";
  } catch {
    if(id!==request||!d.isConnected)return;
    agenda=[];
    status.textContent="Kalenderaftaler kunne ikke hentes";
  }
  paint();
};
const events=()=>[...agenda,...items.map(x=>({...x,type:"news",when:x.published??x.saved})),...media.map(x=>{const m=x.file.match(/_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})_/);return {...x,type:x.kind,when:m?Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])/1000:x.modified,title:x.file}}),...motion.map(x=>({...x,type:"motion",when:x.time,title:x.camera}))].filter(x=>(!filter.value||x.type===filter.value)&&(["news","agenda"].includes(x.type)||!camera.value||x.title.toLowerCase().includes(camera.value.toLowerCase()))).sort((a,b)=>b.when-a.when);const paint=()=>{const visible=events();grid.replaceChildren();monthLabel.textContent=month.toLocaleDateString("da-DK",{month:"long",year:"numeric",timeZone:"UTC"});for(const day of ["Ma","Ti","On","To","Fr","Lø","Sø"]){const el=document.createElement("span");el.textContent=day;grid.append(el)}for(let i=0;i<(month.getUTCDay()+6)%7;i++)grid.append(document.createElement("span"));const days=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();for(let n=1;n<=days;n++){const k=monthKey()+"-"+String(n).padStart(2,"0"),count=visible.filter(x=>occurs(x,k)).length,b=document.createElement("button");b.textContent=n+(count?" · "+count:"");const dots=document.createElement("span");dots.className="calendar-dots";for(const type of ["news","agenda","snapshots","recordings","motion"]){if(visible.some(x=>x.type===type&&occurs(x,k))){const dot=document.createElement("i");dot.dataset.type=type;dots.append(dot)}}b.append(dots);b.setAttribute("aria-pressed",String(selected===k));b.onclick=()=>{selected=k;allDates=false;paint()};grid.append(b)}
list.replaceChildren();const query=search.value.toLocaleLowerCase("da-DK");for(const item of visible){const t=new Date(item.when*1000);if((selected?!occurs(item,selected):!allDates&&(daysFor(item).slice(0,7)>monthKey()||(item.endDay||daysFor(item)).slice(0,7)<monthKey()))||query&&!([item.title,item.body,item.publisher,item.source,item.location].join(" ").toLocaleLowerCase("da-DK").includes(query)))continue;if(item.type==="agenda"){
  const row=document.createElement("section");
  const when=item.allDay?item.startDay+" · Hele dagen":format.format(t)+" – "+format.format(new Date(item.until*1000));
  row.textContent=when+" · "+item.title+(item.location?" · "+item.location:"");
  list.append(row);
  continue;
}if(item.type!=="news"){const row=document.createElement("section"),label=document.createElement("span");label.textContent=format.format(t)+" · "+({snapshots:"📷",recordings:"🎥",motion:"🟢"}[item.type])+" "+item.title;row.append(label);if(item.type!=="motion"&&permit("captureAllowPlayback")){const b=document.createElement("button");b.textContent=item.type==="snapshots"?"Vis":"Afspil";b.onclick=async()=>{try{const result=await this._hass.callWS({type:"tiny_liveboard/media_gallery",profile:this.activeProfile||"",action:"resolve",kind:item.kind,file:item.file});const el=document.createElement(item.kind==="snapshots"?"img":"video");el.controls=true;el.style.maxWidth="100%";el.src=this._hass.hassUrl?this._hass.hassUrl(result.url):result.url;row.after(el);b.disabled=true}catch(e){b.textContent=e.message}};row.append(b)}list.append(row);continue}const row=document.createElement("section"),open=document.createElement("button"),del=document.createElement("button");open.textContent=(item.published==null?"Udgivelsesdato ukendt · gemt ":"Udgivet ")+format.format(t)+" · "+item.title;open.onclick=()=>{d.close();this.showNews([item])};del.textContent="Fjern";del.onclick=async()=>{try{items=(await ws("delete",item.url)).items;paint()}catch(e){del.textContent=e.message}};row.append(open,del);list.append(row)}if(!list.childElementCount)list.textContent="Ingen hændelser i det valgte tidsrum"};
const move=delta=>{month.setUTCMonth(month.getUTCMonth()+delta);selected="";allDates=false;agenda=[];paint();void loadAgenda()};
prev.onclick=()=>move(-1);next.onclick=()=>move(1);all.onclick=()=>{selected="";allDates=true;paint()};search.oninput=paint;filter.onchange=paint;camera.oninput=paint;void loadAgenda();try{items=(await ws("list")).items;paint()}catch(e){list.textContent=e.message}try{media=(await this._hass.callWS({type:"tiny_liveboard/media_gallery",profile:this.activeProfile||"",action:"list"})).items||[];paint()}catch{}if(permit("captureAllowGallery")){try{motion=await this._hass.callWS({type:"tiny_liveboard/motion_history",profile:this.activeProfile||""});paint()}catch{}}}
renderNews(items,fallback,allItems=items){const news=this.shadowRoot.querySelector(".news");news.replaceChildren();this.newsItems=allItems;this.refreshNewsWidgets();items.forEach((item,i)=>{const b=document.createElement("button");b.className="news-item";b.append(this.newsBadge(item),document.createTextNode(item.title));b.onclick=()=>this.showNews(items,i);news.append(b)});if(!items.length)news.textContent=fallback;this.debug("news_ticker_render",items.length?"rendered":"empty",{articles:items.length});news.style.animationName="none";void news.offsetWidth;news.style.animationName="scroll";this.updateTickerSpeed()}
updateNewsIfNeeded(){
  if(!this.previewMode&&!this.studioRequested&&(this.cfg.dockNews!=="no"||(this.cfg.widgets||[]).some(item=>item.kind==="news"&&!item.newsFeeds?.length))&&!this.newsItems?.length)void this.updateNews();
}
newsProfileName(){return (this.previewMode?this.previewProfile:this.profileName)||""}
newsFailures(status){
  return Object.entries(status||{}).filter(([,state])=>state.ok===false)
    .map(([name,state])=>name+": "+(state.error||"Kilde utilgængelig")).join(" · ");
}
async updateNews(){
  if(this.cfg.dockNews==="no"&&!(this.cfg.widgets||[]).some(widget=>widget.kind==="news"&&!widget.newsFeeds?.length))return;
  if(this.newsLoading){this.newsPending=true;return}
  this.newsLoading=true;
  const profile=this.newsProfileName();
  if(this.newsProfile!==profile){
    this.newsProfile=profile;
    this.newsSignature="";
    this.newsItems=[];
    this.newsMessage="Henter nyheder…";
    if(this.shadowRoot.querySelector(".news"))this.renderNews([],this.newsMessage);
  }
  try{
    const result=await this._hass.callWS({type:"tiny_liveboard/news",profile});
    if(profile!==this.newsProfileName()||!this.isConnected)return;
    const items=Array.isArray(result.items)?result.items:[];
    recordNews(this.debugSurface,"news_profile",result);
    this.newsStatus=result.status;
    this.newsMessage=this.newsFailures(result.status);
    const q=s=>this.shadowRoot.querySelector(s);
    if(!q(".news"))return;
    const urgent=items.filter(item=>item.breaking===true);
    const list=urgent.length?urgent:items;
    const signature=JSON.stringify([items,this.newsMessage]);
    if(this.newsSignature!==signature){
      this.newsSignature=signature;
      this.renderNews(list,this.newsMessage||this.cfg.news||"Ingen nyheder tilgængelige",items);
    }
    q(".ticker b").title=this.newsMessage;
    q(".ticker b").textContent=urgent.length?"BREAKING NEWS":this.newsMessage&&!items.length?"NYHEDER · KILDEFEJL":"NYHEDER";
    q(".ticker").style.background=urgent.length?(this.cfg.breakingColor||"#ffda19"):(this.cfg.boardTheme?"var(--tl-surface)":this.cfg.newsColor||"#174e85");
    q(".ticker").style.color=urgent.length?"#111":this.cfg.boardTheme?"var(--tl-text)":"#fff";
    q(".date").style.color=urgent.length?"#111":this.cfg.boardTheme?"var(--tl-text)":"#fff";
  }catch(error){
    if(profile!==this.newsProfileName()||!this.isConnected)return;
    this.debug("news_profile",errorKind(error));
    this.newsMessage="Nyhedsforbindelsen er utilgængelig";
    this.newsSignature="";
    const label=this.shadowRoot.querySelector(".ticker b");
    if(label){label.textContent="NYHEDER · OFFLINE";label.title=this.newsMessage}
    if(!this.newsItems?.length&&label)this.renderNews([],this.newsMessage);
    else this.refreshNewsWidgets();
  }finally{
    this.newsLoading=false;
    if(this.newsPending){this.newsPending=false;if(this.isConnected)queueMicrotask(()=>this.updateNews())}
  }
}
editMotionZones(i,input,exclude){const d=document.createElement("dialog");d.className="news-reader";const stage=document.createElement("div");stage.style.cssText="position:relative;aspect-ratio:16/9;background:#111;touch-action:none;overflow:hidden";const entity=this.cfg["camera"+i];const image=document.createElement("img");image.style.cssText="width:100%;height:100%;object-fit:fill;pointer-events:none";const state=this._hass.states[entity];if(state?.attributes.entity_picture)image.src=state.attributes.entity_picture;stage.append(image);let zones=[];try{zones=JSON.parse(input.value);if(!Array.isArray(zones))zones=[]}catch{}const paint=()=>{stage.querySelectorAll(".zone-box").forEach(e=>e.remove());for(const z of zones){const b=document.createElement("div");b.className="zone-box";b.style.cssText="position:absolute;pointer-events:none;border:2px solid "+(exclude?"#ff4444":"#00ffba")+";background:"+(exclude?"#ff444433":"#00ffba33")+";left:"+z[0]+"%;top:"+z[1]+"%;width:"+z[2]+"%;height:"+z[3]+"%;box-sizing:border-box";stage.append(b)}};let start=null;const point=e=>{const r=stage.getBoundingClientRect();return [Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))]};stage.onpointerdown=e=>{start=point(e);stage.setPointerCapture(e.pointerId)};stage.onpointerup=e=>{if(!start)return;const end=point(e),z=[Math.min(start[0],end[0]),Math.min(start[1],end[1]),Math.abs(end[0]-start[0]),Math.abs(end[1]-start[1])];start=null;if(z[2]>1&&z[3]>1&&zones.length<20){zones.push(z.map(n=>Math.round(n*100)/100));paint()}};const undo=document.createElement("button"),clear=document.createElement("button"),save=document.createElement("button"),cancel=document.createElement("button");undo.textContent="Fortryd zone";undo.onclick=()=>{zones.pop();paint()};clear.textContent="Ryd";clear.onclick=()=>{zones=[];paint()};save.textContent="Gem zoner";save.onclick=()=>{input.value=JSON.stringify(zones);input.dispatchEvent(new Event("change",{bubbles:true}));d.close()};cancel.textContent="Annuller";cancel.onclick=()=>d.close();d.append(stage,undo,clear,save,cancel);d.addEventListener("close",()=>d.remove(),{once:true});this.shadowRoot.append(d);d.showModal();paint()}
async mediaGallery(initialCamera="",todayOnly=false){const permit=k=>this._hass.user?.is_admin||(String(this.cfg.captureUsers||"").split(",").map(x=>x.trim()).includes(this._hass.user?.id)&&this.cfg[k]==="yes");if(!permit("captureAllowGallery"))return;const dialog=document.createElement("dialog");dialog.className="news-reader media-gallery";const header=document.createElement("header"),title=document.createElement("h2"),close=document.createElement("button");title.textContent="Kameraoptagelser · galleri";close.textContent="× Luk";close.onclick=()=>dialog.close();header.append(title,close);const filter=document.createElement("select");for(const [v,t] of [["","Alle medier"],["snapshots","Snapshots"],["recordings","Videoer"],["locked","Låste filer"]]){const o=document.createElement("option");o.value=v;o.textContent=t;filter.append(o)}const search=document.createElement("input");search.placeholder="Kamera eller dato";const info=document.createElement("p"),grid=document.createElement("div");grid.className="media-grid";const date=document.createElement("input");date.type="date";date.setAttribute("aria-label","Optagelsesdato");const view=document.createElement("select");view.add(new Option("Galleri","grid"));view.add(new Option("Tidslinje","timeline"));const clear=document.createElement("button");clear.textContent="Alle datoer";clear.onclick=()=>{date.value="";paint()};const galleryControls=document.createElement("div");galleryControls.className="wall-gallery-controls";
const cameraFilter=document.createElement("select"),recent=document.createElement("button"),today=document.createElement("button");
today.type="button";today.textContent="Dagens optagelser";
today.onclick=()=>{date.value=dayFormatter.format(new Date());recent.setAttribute("aria-pressed","false");paint()};
cameraFilter.setAttribute("aria-label","Filtrér efter kamera");
cameraFilter.add(new Option("Alle kameraer",""));
for(const id of ["c0","c1"]){
  const name=this.cfg.elementSettings?.[id]?.title||componentNames[id];
  cameraFilter.add(new Option(name,name));
}
cameraFilter.value=initialCamera;
if(cameraFilter.selectedIndex<0)cameraFilter.value="";
recent.type="button";recent.textContent="I dag og i går";recent.setAttribute("aria-pressed","false");
recent.onclick=()=>{recent.setAttribute("aria-pressed",String(recent.getAttribute("aria-pressed")!=="true"));date.value="";paint()};
clear.onclick=()=>{date.value="";recent.setAttribute("aria-pressed","false");paint()};
cameraFilter.onchange=()=>paint();
if(this.wallLayout){
  const mediaTypes=document.createElement("div");mediaTypes.className="wall-tabs";
  filter.setAttribute("aria-label","Medietype");
  filter.hidden=true;
  for(const [key,label] of [["","Alle"],["recordings","Video"],["snapshots","Stillbilleder"],["locked","Låste"]]){
    const choice=document.createElement("button");choice.type="button";choice.textContent=label;
    choice.setAttribute("aria-pressed",String(!key));choice.onclick=()=>{
      filter.value=key;
      for(const entry of mediaTypes.children)entry.setAttribute("aria-pressed",String(entry===choice));
      paint();
    };
    mediaTypes.append(choice);
  }
  galleryControls.append(mediaTypes);
}
galleryControls.append(filter,cameraFilter,today,recent,date,clear,view,search);
const split=this.wallLayout?document.createElement("div"):null;
const player=split?document.createElement("section"):null;
if(split){
  split.className="wall-gallery-split";player.className="wall-panel wall-gallery-player";
  const hint=document.createElement("p");hint.textContent="Vælg en video eller et billede fra galleriet.";player.append(hint);
  const recentMedia=document.createElement("section"),recentHeading=document.createElement("h3");
  recentHeading.textContent="Seneste optagelser";recentMedia.className="wall-gallery-recent";
  recentMedia.append(recentHeading,grid);split.append(player,recentMedia);
}
dialog.append(header,galleryControls,info,split||grid);this.showDashboardDialog(dialog);
const ws=(action,item={})=>this._hass.callWS({type:"tiny_liveboard/media_gallery",profile:this.activeProfile||"",action,...item});
const resolve=async item=>{const r=await ws("resolve",{kind:item.kind,file:item.file});return this._hass.hassUrl?this._hass.hassUrl(r.url):r.url};
let items=[], playbackRequest=0, selectedFile="";
const release=()=>{
  const playing=player?.querySelector("video");
  if(playing){playing.pause();playing.removeAttribute("src");playing.load()}
};
dialog.addEventListener("close",()=>{playbackRequest++;release()},{once:true});
const cameraLabel=item=>{
  for(const slot of [0,1]){
    const entity=this.cfg["camera"+slot]||"camera.tiny_liveboard_direct_"+slot;
    const match=/^(.+)_\d{8}_\d{6}_[a-f0-9]{8}(?:_pre)?\.(?:jpg|png|mp4)$/.exec(item.file);
    if(match?.[1]===entity.replace(".","_"))return this.cfg.elementSettings?.["c"+slot]?.title||componentNames["c"+slot];
  }
  return "";
};
const localDate=x=>{const m=x.file.match(/_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})_/);const d=m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])):new Date(x.modified*1000);return d};const zone=this._hass.config?.time_zone;
let dayFormatter;
try{dayFormatter=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"})}
catch{dayFormatter=new Intl.DateTimeFormat("sv-SE",{year:"numeric",month:"2-digit",day:"2-digit"})}
const day=x=>dayFormatter.format(localDate(x));
if(todayOnly){date.value=dayFormatter.format(new Date());view.value="timeline"}
const recentDay=item=>{
  const today=dayFormatter.format(new Date());
  const yesterday=new Date(today+"T12:00:00Z");
  yesterday.setUTCDate(yesterday.getUTCDate()-1);
  return [today,yesterday.toISOString().slice(0,10)].includes(day(item));
};
const playInGallery=async(item)=>{
  const request=++playbackRequest;
  selectedFile=item.file;
  for(const entry of grid.querySelectorAll("section[data-file]"))entry.classList.toggle("wall-media-selected",entry.dataset.file===selectedFile);
  release();
  const heading=document.createElement("h3"),notice=document.createElement("p");
  heading.textContent=[cameraLabel(item),item.label,localDate(item).toLocaleString("da-DK",{timeZone:zone,dateStyle:"medium",timeStyle:"short"})].filter(Boolean).join(" · ");
  notice.textContent="Henter mediet…";notice.setAttribute("role","status");
  player.replaceChildren(heading,notice);
  try{
    const url=await resolve(item);
    if(request!==playbackRequest||!dialog.open)return;
    const element=document.createElement(item.kind==="recordings"?"video":"img");
    if(element.tagName==="VIDEO"){element.controls=true;element.playsInline=true}
    else element.alt=item.label||cameraLabel(item)||"Kamerabillede";
    element.onerror=()=>{notice.textContent="Mediet kunne ikke afspilles."};
    element.src=url;
    notice.textContent="";
    player.insertBefore(element,notice);
    if(element.tagName==="VIDEO"){
      player.insertBefore(clipControls(element,permit("captureAllowRecord")?async(start,end)=>{
        await ws("clip",{kind:item.kind,file:item.file,start,end});
        await refresh();
      }:null),notice);
      void element.play().catch(()=>{});
    }
  }catch{if(request===playbackRequest&&dialog.open)notice.textContent="Mediet kunne ikke hentes."}
};
const paint=()=>{grid.replaceChildren();grid.classList.toggle("media-timeline",view.value==="timeline");let previous="";for(const item of [...items].sort((a,b)=>localDate(b)-localDate(a)).filter(x=>(!date.value||day(x)===date.value)&&(!cameraFilter.value||cameraLabel(x)===cameraFilter.value)&&(recent.getAttribute("aria-pressed")!=="true"||recentDay(x))&&(!filter.value||x.kind===filter.value||filter.value==="locked"&&x.locked)&&[x.file,x.label,cameraLabel(x)].some(value=>value?.toLowerCase().includes(search.value.toLowerCase())))){if(view.value==="timeline"&&previous!==day(item)){const h=document.createElement("h3");h.textContent=localDate(item).toLocaleDateString("da-DK",{dateStyle:"full"});grid.append(h);previous=day(item)}const tile=document.createElement("section"),label=document.createElement("small");
tile.dataset.file=item.file;tile.classList.toggle("wall-media-selected",item.file===selectedFile);label.textContent=localDate(item).toLocaleTimeString("da-DK")+" · "+(item.label||cameraLabel(item)||item.file)+(item.label&&cameraLabel(item)?" · "+cameraLabel(item):"")+" · "+(item.size/1048576).toFixed(1)+" MB";if(this.wallLayout){
  const type=document.createElement("span");type.className="wall-media-type";
  type.textContent=(item.kind==="snapshots"?"Foto":"Video")+(cameraLabel(item)?" · "+cameraLabel(item):"");
  tile.append(type);
}
const preview=document.createElement(item.kind==="snapshots"?"img":"video");if(item.kind==="recordings"){preview.controls=!player;preview.preload="none"}else preview.loading="lazy";const load=document.createElement("button");load.textContent=item.kind==="snapshots"?"Vis billede":"Afspil";load.onclick=async()=>{if(player){await playInGallery(item);return}try{preview.src=await resolve(item);if(preview.tagName==="VIDEO")await preview.play()}catch(e){info.textContent=e.message}};const download=document.createElement("button");download.textContent="Hent";download.onclick=async()=>{try{const a=document.createElement("a");a.href=await resolve(item);a.download=item.file;a.click()}catch(e){info.textContent=e.message}};const del=document.createElement("button");del.textContent="Slet";del.disabled=!!item.locked;del.title=item.locked?"Lås filen op før sletning":"Slet permanent";del.onclick=async()=>{if(!confirm("Slet "+item.file+" permanent?"))return;try{await ws("delete",{kind:item.kind,file:item.file});await refresh()}catch(e){info.textContent=e.message}};const lock=document.createElement("button");lock.textContent=item.locked?"🔒 Lås op":"🔓 Lås";lock.setAttribute("aria-pressed",String(!!item.locked));lock.onclick=async()=>{lock.disabled=true;try{await ws(item.locked?"unlock":"lock",{kind:item.kind,file:item.file});await refresh()}catch(e){info.textContent=e.message;lock.disabled=false}};if(item.locked)label.textContent="🔒 "+label.textContent;tile.append(preview,label);
if(this._hass.user?.is_admin){
  const rename=document.createElement("button");
  rename.textContent="Omdøb";
  rename.onclick=async()=>{
    const value=prompt("Visningsnavn for mediet. Tomt felt fjerner dit navn.",item.label||"");
    if(value===null)return;
    if(value.length>120){info.textContent="Navnet må højst være 120 tegn.";return}
    rename.disabled=true;
    try{await ws("rename",{kind:item.kind,file:item.file,label:value});await refresh()}
    catch(error){info.textContent=error.message||"Mediet kunne ikke omdøbes."}
    finally{rename.disabled=false}
  };
  tile.append(rename);
}
if(permit("captureAllowPlayback"))tile.append(load,download);
if(permit("captureAllowPlayback")){
  const share=document.createElement("button");
  share.textContent="Del";
  share.onclick=()=>shareDialog(this.shadowRoot,this._hass,{
    title:item.label||cameraLabel(item)||"Kameramedie", resolve:()=>resolve(item),
    name:(item.label||cameraLabel(item)||"Tiny LiveBoard").replace(/[\\/:*?"<>|]/g,"_")+item.file.slice(item.file.lastIndexOf(".")), size:item.size
  });
  tile.append(share);
}
if(permit("captureAllowLock"))tile.append(lock);if(permit("captureAllowDelete"))tile.append(del);grid.append(tile);if(permit("captureAllowPlayback")&&item.kind==="snapshots")resolve(item).then(url=>{if(preview.isConnected)preview.src=url}).catch(()=>{});else if(permit("captureAllowPlayback")&&item.kind==="recordings"){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();ws("thumbnail",{kind:item.kind,file:item.file}).then(r=>{if(preview.isConnected)preview.poster=r.image}).catch(()=>{})}});observer.observe(preview);dialog.addEventListener("close",()=>observer.disconnect(),{once:true})}}};const refresh=async()=>{try{const r=await ws("list");items=r.items;info.textContent=items.length+" filer · "+(r.bytes/1048576).toFixed(1)+" MB";paint()}catch(e){info.textContent=e.message}};date.onchange=()=>{recent.setAttribute("aria-pressed","false");paint()};filter.onchange=view.onchange=paint;search.oninput=paint;await refresh()}
cameraMediaControls(i){const frame=this.shadowRoot.querySelector("#c"+i);
frame.querySelector(".camera-restart")?.remove();frame.querySelector(".capture-tools")?.remove();const direct=this.cfg["captureRtsp"+i],entity=this.cfg["camera"+i]||"camera.tiny_liveboard_direct_"+i;if((!this._hass.user?.is_admin&&!String(this.cfg.captureUsers||"").split(",").map(x=>x.trim()).includes(this._hass.user?.id))||(!direct&&!this.cfg["camera"+i])||this.cfg["capture"+i]!=="yes")return;const bar=document.createElement("div");bar.className="capture-tools";bar.hidden=this.mode!=="c"+i;bar.onclick=e=>e.stopPropagation();const status=document.createElement("span");status.setAttribute("role","status");let recording=false,actionBusy=false;const make=(label,svg,action)=>{const b=document.createElement("button");b.title=label;b.setAttribute("aria-label",label);b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">'+svg+'</svg>';b.onclick=async e=>{e.stopPropagation();if(actionBusy)return;actionBusy=true;b.disabled=true;const operation=typeof action==="function"?action():action;try{const result=await this._hass.callWS({type:"tiny_liveboard/camera_media",entity,slot:i,profile:this.activeProfile||"",action:operation,minutes:Math.max(1,Math.min(60,Math.round(Number(this.cfg.captureMinutes)||30)))});this.debug("media_"+operation,result.error?"failed":result.file?"file_saved":result.recording?"recording":"confirmed",{slot:i+1});if(result.recording!==undefined)recording=result.recording;status.textContent=result.error|| (result.file?"Gemt: "+result.file:recording?"REC":"");if(result.drive==="queued")status.textContent+=" · I kø til Google Drev";
if(result.drive?.startsWith("queue_")&&result.drive!=="queued")status.textContent+=" · Kun gemt lokalt";
if(recording)status.textContent="REC";rec.dataset.recording=String(recording);rec.title=recording?"Stop optagelse":"Start optagelse";rec.setAttribute("aria-label",rec.title)}catch(e){this.debug("media_"+operation,errorKind(e),{slot:i+1});status.textContent=e.message||"Mediefejl"}finally{
  actionBusy=false;b.disabled=false;
  if(operation==="snapshot"){
    const feedback=frame.querySelector(".wall-camera-feedback");
    if(feedback)feedback.textContent=status.textContent;
  }
}};return b};const snap=make("Gem snapshot",'<path d="M3 6h5l2-3h4l2 3h5v15H3z"/><circle cx="12" cy="13" r="4"/>',"snapshot"),rec=make("Start optagelse",'<circle class="rec-dot" cx="12" cy="12" r="7" fill="#ff4141" stroke="none"/><rect class="rec-stop" x="5" y="5" width="14" height="14" fill="#ff4141" stroke="none"/>',()=>recording?"stop":"start");const gallery=document.createElement('button');gallery.title='Mediegalleri';gallery.textContent='▣';gallery.onclick=e=>{e.stopPropagation();this.mediaGallery()};snap.dataset.captureAction="snapshot";if(this._hass.user?.is_admin||this.cfg.captureAllowSnapshot==="yes")bar.append(snap);if(this._hass.user?.is_admin||this.cfg.captureAllowRecord==="yes")bar.append(rec);if(this._hass.user?.is_admin||this.cfg.captureAllowGallery==="yes")bar.append(gallery);bar.append(status);frame.append(bar);let nextStatus=0, pending=false;
bar.syncStatus=async()=>{
  if(!bar.isConnected||bar.hidden||document.hidden||actionBusy||pending||!rec.isConnected||Date.now()<nextStatus)return;
  pending=true;
  nextStatus=Date.now()+5000;
  try{
    const r=await this._hass.callWS({type:"tiny_liveboard/camera_media",entity,slot:i,profile:this.activeProfile||"",action:"status"});
    if(!bar.isConnected||actionBusy)return;recording=r.recording;rec.dataset.recording=String(recording);rec.title=recording?"Stop optagelse":"Start optagelse";rec.setAttribute("aria-label",rec.title);if(recording)status.textContent="REC "+new Date((r.elapsed||0)*1000).toISOString().slice(11,19);else if(r.error)status.textContent=r.error;else if(status.textContent.startsWith("REC"))status.textContent=""}catch{}finally{pending=false}
};bar.syncStatus()}
connectCamera(i){
const frame=this.shadowRoot.querySelector("#c"+i);
frame.querySelector(".camera-diag")?.remove();
const metrics=frame.querySelector(".camera-metrics");
metrics.hidden=true;
if(!this.mainVisible("c"+i)||(!this.cameraURL(i)&&!this.cfg["camera"+i])){
  frame.querySelector(".camera-status").textContent="Vælg kamera i Studio";
  return {ratio:16/9,enabled:this.mainVisible("c"+i),close(){}};
}
const url=this.cameraURL(i),entity=this.cfg["camera"+i];
const native=entity?this.nativeCamera(frame,entity):null;
let c=native;
if(url){
  let usingNative=false,preferredTimer=0;
  const direct=new CameraEngine(frame,url,()=>this.layout(),()=>{
    if(!native)return false;
    usingNative=true;
    native.connect();
    preferredTimer=setTimeout(()=>{
      if(!usingNative)return;
      native.close();
      usingNative=false;
      direct.failures=1;
      direct.connect();
    },300000);
    return true;
  });
  c={
    get ratio(){return usingNative?native.ratio:direct.ratio},
    connect:()=>direct.connect(),
    close:()=>{clearTimeout(preferredTimer);direct.close();native?.close()},
    refresh:()=>{if(usingNative)native.refresh()},
    renderDiagnostics:()=>usingNative?native.renderDiagnostics():direct.renderDiagnostics(),
    sampleStats:()=>usingNative?undefined:direct.sampleStats()
  };
}
c.enabled=true;
c.connect();
const diagnostics=document.createElement("button");
diagnostics.className="camera-diag";
diagnostics.textContent="Signal";
diagnostics.setAttribute("aria-expanded","false");
diagnostics.hidden=this.mode!=="c"+i;
diagnostics.onclick=async event=>{
  event.stopPropagation();
  metrics.hidden=!metrics.hidden;
  diagnostics.setAttribute("aria-expanded",String(!metrics.hidden));
  if(!metrics.hidden){
    await c.sampleStats?.();
    if(diagnostics.isConnected)c.renderDiagnostics?.();
  }
};
const restart=document.createElement("button");
restart.className="camera-restart";
restart.textContent="Genstart kamera";
restart.hidden=this.mode!=="c"+i;
restart.onclick=event=>{event.stopPropagation();c.close();this.cameras[i]=this.connectCamera(i);this.layout()};
frame.querySelector(".camera-restart")?.remove();
frame.append(diagnostics,restart);
this.cameraMediaControls(i);const indicator=document.createElement("span");indicator.className="motion-indicator";indicator.textContent="BEVÆGELSE";frame.querySelector(".motion-indicator")?.remove();frame.append(indicator);frame.querySelector(".motion-bounds")?.remove();const bounds=document.createElement("div");bounds.className="motion-bounds";bounds.hidden=true;frame.append(bounds);const syncMotion=()=>{if(!indicator.isConnected)return;const state=this._hass.states["binary_sensor.tiny_liveboard_camera_"+(i+1)+"_motion"];indicator.hidden=!(state?.state==="on"&&state.attributes.camera===(this.cfg["captureRtsp"+i]?"camera.tiny_liveboard_direct_"+i:this.cfg["camera"+i]));const level=this._hass.states["sensor.tiny_liveboard_camera_"+(i+1)+"_motion_level"];const rect=level?.attributes?.bounds;bounds.hidden=indicator.hidden||!Array.isArray(rect)||rect.length!==4;if(!bounds.hidden){Object.assign(bounds.style,{left:rect[0]+"%",top:rect[1]+"%",width:rect[2]+"%",height:rect[3]+"%"})} };const refresh=c.refresh?.bind(c);c.refresh=()=>{refresh?.();syncMotion()};syncMotion();return c}
nativeCamera(frame,entity){
  const video=frame.querySelector("video"),status=frame.querySelector(".camera-status");
  let player=null,image=null,timer=0,imageTimer=0,closed=true,delay=45000,started=0,last=0;
  let monitor=frameMonitor(), nextCheck=0, waiting=false, watchdog=0;
  const available=()=>{const state=this._hass.states[entity];return !!state&&!["unknown","unavailable"].includes(state.state)};
  const clean=()=>{
    clearTimeout(timer);clearTimeout(imageTimer);
    player?.remove();player=null;
    if(image){image.onload=null;image.onerror=null;image.removeAttribute("src");image.remove();image=null}
  };
  const fallback=()=>{
    if(closed)return;
    clean();
    status.textContent="Home Assistant: ingen livevideo · prøver stillbillede";
    const state=this._hass.states[entity];
    const picture=state?.attributes?.entity_picture;
    if(typeof picture==="string"&&picture.startsWith("/api/camera_proxy/")){
      const img=image=document.createElement("img");
      img.alt="Seneste kamerabillede";
      img.referrerPolicy="no-referrer";
      img.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:contain";
      frame.prepend(img);
      img.onload=()=>{if(image===img)status.textContent="Stillbillede · venter på livevideo"};
      img.onerror=()=>{if(image===img)status.textContent="Home Assistant: kamera utilgængeligt"};
      const path=new URL(picture,location.origin);
      path.searchParams.set("_tl",String(Date.now()));
      img.src=this._hass.hassUrl?this._hass.hassUrl(path.pathname+path.search):path.href;
      imageTimer=setTimeout(()=>{
        if(image===img&&!img.complete){
          img.removeAttribute("src");
          status.textContent="Home Assistant: kamera svarer ikke";
        }
      },12000);
    }
    timer=setTimeout(connect,delay);
    delay=Math.min(delay*2,180000);
  };
  const connect=()=>{
    clean();closed=false;waiting=false;
    if(!available()){
      status.textContent="Home Assistant: kameraet mangler eller er utilgængeligt";
      waiting=true;
      return;
    }
    monitor=frameMonitor();started=Date.now();nextCheck=0;
    video.hidden=true;video.style.display="none";
    status.textContent="Home Assistant: forbinder til kamera";
    const card=player=document.createElement("ha-camera-stream");
    card.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0";
    card.hass=this._hass;card.stateObj=this._hass.states[entity];card.muted=true;
    card.allowExoPlayer=false;card.fitMode="contain";
    // HA owns signalling, protocol fallback and acquisition of a fresh stream URL.
    // Its load events can arrive before decoded video is actually advancing.
    frame.prepend(card);
    timer=setTimeout(fallback,22000);
  };
  const controller={
    ratio:16/9,connect:()=>{connect();if(!watchdog)watchdog=setInterval(()=>controller.refresh(),3000)},
    refresh:()=>{
      if(closed)return;
      if(!available()){
        if(!waiting){clean();waiting=true;status.textContent="Home Assistant: kameraet er utilgængeligt"}
        return;
      }
      if(waiting){connect();return}
      if(!player)return;
      if(player.hass!==this._hass)player.hass=this._hass;
      const state=this._hass.states[entity];
      if(player.stateObj!==state)player.stateObj=state;
      const now=Date.now();
      if(now<nextCheck||document.hidden)return;
      nextCheck=now+3000;
      const frameState=monitor(activeVideo(player.shadowRoot||player),now);
      if(frameState.progressed){
        last=frameState.last;delay=45000;clearTimeout(timer);
        player.style.opacity="1";status.textContent="LIVE · Home Assistant";
      }else if(now-Math.max(started,frameState.last)>18000)fallback();
    },
    close:()=>{closed=true;clearInterval(watchdog);watchdog=0;clean();video.hidden=false;video.style.removeProperty("display")},
    renderDiagnostics:()=>{
      const panel=frame.querySelector(".camera-metrics");
      if(panel)panel.textContent=["Home Assistant",entity,status.textContent||"Afventer video","Seneste videoframe: "+(last?new Date(last).toLocaleTimeString():"—")].join("\n");
    }
  };
  return controller;
}

applyConfig(cfg){
  this.surveillance?.close();
  const old=this.cfg, urls=[0,1].map(i=>this.cameraURL(i));
  const changed=key=>JSON.stringify(old[key])!==JSON.stringify(cfg[key]);
  this.cfg=cfg;
  applyTheme(this,cfg);
  this.updateToolbar();
  const permissionsChanged=Object.keys(cfg).some(key=>key.startsWith("capture")&&changed(key));
  for(let i=0;i<2;i++){
    if(!this.previewMode&&!this.studioRequested&&(urls[i]!==this.cameraURL(i)||changed("camera"+i)||(old.visibility?.["c"+i]===false)!==(cfg.visibility?.["c"+i]===false))){
      this.cameras[i].close();
      this.cameras[i]=this.connectCamera(i);
    }else if(permissionsChanged)this.cameraMediaControls(i);
  }
  if(changed("widgets"))this.updateWidgets(old.widgets,cfg.widgets);
  if(changed("dockNews")||changed("widgets")){
    if(this.previewMode&&this.newsProfile!==this.newsProfileName()&&!this.newsLoading)void this.updateNews();
    else this.updateNewsIfNeeded();
  }
  if(this.mode!=="normal"&&(cfg.visibility?.[this.mode]===false||

      this.mode?.startsWith("widget:")&&(!cfg.widgets?.[Number(this.mode.slice(7))]?.fullscreen||changed("widgets")&&
        JSON.stringify(old.widgets?.map(v=>v.kind))!==JSON.stringify(cfg.widgets?.map(v=>v.kind))))){
    clearTimeout(this.returnTimer);this.mode="normal";
  }
  if(changed("news")&&!this.newsItems?.length)this.renderNews([],cfg.news||"Ingen nyheder tilgængelige");
  this.updateTickerSpeed();
  this.layout();
  this.refresh();
  if(!this.previewMode&&!this.studioRequested){
    if(changed("_activeProfile")||changed("sources")||changed("customNewsFeeds")||changed("newsColor")||changed("breakingColor")||changed("boardTheme"))this.updateNews();
  }
}

cameraURL(i){try{return this.cfg.go2rtc&&this.cfg["streamName"+i]?streamURL(this.cfg.go2rtc,this.cfg["streamName"+i]):this.cfg["stream"+i]}catch{return ""}}
focus(mode){this.mode=this.mode===mode?"normal":mode;clearTimeout(this.returnTimer);const delay=Number(this.cfg.autoReturn);if(this.mode!=="normal"&&delay>0)this.returnTimer=setTimeout(()=>{this.mode="normal";this.layout()},Math.min(3600,delay)*1000);this.layout();}
fitBoard(){
  const board=this.shadowRoot.querySelector(".board");
  const width=this.clientWidth,height=this.clientHeight;
  if(!width||!height)return;
  const aspect=this.cfg.screenFormat==="16:9"?16/9:0;
  const fittedWidth=aspect?Math.min(width,height*aspect):width;
  const fittedHeight=aspect?fittedWidth/aspect:height;
  board.style.setProperty("--tl-width",fittedWidth+"px");
  board.style.setProperty("--tl-height",fittedHeight+"px");
  this.style.setProperty("--tl-host-width",width/100+"px");
  this.style.setProperty("--tl-host-height",height/100+"px");
  this.dataset.short=String(height<=650);
  this.layoutScale=boardScale(fittedWidth,fittedHeight,this.cfg.screenScale);
  this.style.setProperty("--tl-text-scale",String(this.layoutScale));
  board.dataset.narrow=String(fittedWidth<540);
  this.dataset.compact=String(fittedWidth<=720);
  this.dataset.tiny=String(fittedWidth<=440);
}
layout(){
  const q=selector=>this.shadowRoot.querySelector(selector),stage=q(".stage");
  if(!stage)return;
  this.fitBoard();
  q(".board").classList.toggle("widget-focused",!!this.mode?.startsWith("widget:"));
  q(".board").classList.toggle("no-news-dock",this.cfg.dockNews==="no");
  const override=q("#schedule-override");
  const scheduled=Object.values(this.cfg.elementSettings||{}).some(item=>item.schedule?.length)||(this.cfg.widgets||[]).some(item=>item.schedule?.length);
  override.hidden=!scheduled;
  override.textContent=this.scheduleOverride>Date.now()?"Gendan tidsstyring":"Vis planlagte i 15 min.";
  const width=stage.clientWidth,height=stage.clientHeight;
  const area=this.wallLayout=wallArea(this.cfg.widgets||[],widget=>this.scheduledVisible(widget));
  q(".board").classList.toggle("wall-dashboard",!!area);
  const edit=q("#edit"),editText=area?"⚙":"⚙ Studio";
  if(edit.textContent!==editText)edit.textContent=editText;
  edit.setAttribute("aria-label","Åbn Studio");
  edit.title="Åbn Studio";
  if(area){
    stage.style.setProperty("--wall-toolbar-gutter",q(".tools").hidden?"0px":q(".tools").offsetWidth+12+"px");
    stage.style.setProperty("--wall-detail-top",area.top+"%");
    stage.style.setProperty("--wall-detail-height",area.bottom-area.top+"%");
  }else stage.querySelector(".wall-detail")?.close();
  const focusBox=area?{x:0,y:area.top,w:100,h:area.bottom-area.top}:{x:0,y:0,w:100,h:100};
  const visible=["c0","c1"].filter(id=>this.mainVisible(id));
  const nominal=defaultBoardBoxes(width,height,["c0","c1"]);
  const boxes={...nominal,...this.cfg.layout};
  const activeWidgets=(this.cfg.widgets||[]).filter(widget=>widgetConfigured(widget)&&this.scheduledVisible(widget));
  const fitted=area?Object.fromEntries(Object.entries(boxes).map(([id,box])=>[
    id,{...box,h:Math.max(0,Math.min(box.h,area.bottom-box.y))}
  ])):fitBoardCameras(boxes,visible,activeWidgets);
  const focusedCamera=visible.includes(this.mode)?this.mode:null;
  const secondary=focusedCamera==="c0"?"c1":"c0";
  const secondarySlot=Number(secondary.slice(1));
  const canInset=!!area&&!this.previewMode&&!!focusedCamera&&visible.includes(secondary)&&
    this.cfg.elementSettings?.[secondary]?.fullscreen!==false&&
    !!(this.cfg["camera"+secondarySlot]||this.cameraURL(secondarySlot));
  const inset=canInset&&!this.hideCameraInset?cameraInsetBox(width,height,area,this.cameras?.[secondarySlot]?.ratio):null;
  const overview=area&&this.mode==="normal"?overviewCameraInset(fitted,visible):null;
  for(const id of ["c0","c1"]){
    const el=q("#"+id);
    const focusInset=!!inset&&id===secondary;
    const small=focusInset||overview?.secondary===id;
    const hidden=!visible.includes(id)||(this.mode!=="normal"&&this.mode!==id&&!small);
    const focused=this.mode===id;
    const box=focused?focusBox:focusInset?inset:fitted[id];
    el.classList.toggle("wall-camera-inset",small);
    el.dataset.autoStack=String(!focused&&!area&&fitted!==boxes);
    if(box) Object.assign(el.style,{left:box.x+"%",top:box.y+"%",width:box.w+"%",height:box.h+"%"});
    el.hidden=hidden||!box?.h;
    el.style.zIndex=String(small?30:Math.max(0,Math.min(29,Number(this.cfg.layers?.[id])||0)));
    const settings=this.cfg.elementSettings?.[id]||{};
    if(el.appliedDesign!==settings.design){
      applyElementDesign(el,settings);
      el.appliedDesign=settings.design;
    }
    el.classList.toggle("element-fade",!!settings.fade);
    const name=el.querySelector(".camera-display-name");
    name.textContent=settings.title||componentNames[id];
    el.setAttribute("aria-label",name.textContent);
    let swap=el.querySelector(".wall-camera-inset-swap");
    if(small&&!swap){
      swap=document.createElement("button");
      swap.type="button";swap.className="wall-camera-inset-swap";swap.textContent="⛶";
      swap.onclick=event=>{event.stopPropagation();this.focus(id)};
      el.append(swap);
    }
    if(swap){
      swap.hidden=!small||this.previewMode||this.cfg.elementSettings?.[id]?.fullscreen===false;
      const label="Gør "+name.textContent+" til stort billede";
      swap.title=label;swap.setAttribute("aria-label",label);
    }
    let toolbar=el.querySelector(".wall-camera-toolbar");
    if(area&&!toolbar){
      toolbar=document.createElement("div");toolbar.className="wall-camera-toolbar";
      const addControl=(label,action)=>{
        const button=document.createElement("button");button.type="button";button.className="wall-button";
        button.textContent=label;button.onclick=event=>{event.stopPropagation();action(button)};
        toolbar.append(button);return button;
      };
      const quality=document.createElement("span");quality.className="wall-camera-quality";toolbar.append(quality);
      const feedback=document.createElement("span");feedback.className="wall-camera-feedback";
      feedback.setAttribute("role","status");toolbar.append(feedback);
      addControl("Snapshot",()=>{
        const capture=el.querySelector('[data-capture-action="snapshot"]');
        if(!capture||capture.disabled)return;
        feedback.textContent="Gemmer…";
        capture.click();
      }).dataset.action="snapshot";
      addControl("Galleri",()=>this.mediaGallery(name.textContent)).dataset.action="gallery";
      addControl("Dagens optagelser",()=>this.mediaGallery(name.textContent,true)).dataset.action="today";
      addControl("Overvågning",()=>startSurveillance(this,Number(id.slice(1)))).dataset.action="surveillance";
      addControl("Spol tilbage",()=>rewindHistory(this,Number(id.slice(1)),name.textContent,
        this._hass.user?.is_admin||this.cfg.captureAllowRecord==="yes")).dataset.action="rewind";
      const expand=addControl("⛶",()=>this.focus(id));
      expand.dataset.action="expand";expand.setAttribute("aria-label","Udvid kamera");
      addControl("Lyd",button=>{
        const video=activeVideo(el);
        if(!video)return;
        video.muted=!video.muted;
        button.setAttribute("aria-pressed",String(!video.muted));
      }).dataset.action="audio";
      const other=id==="c0"?"c1":"c0";
      addControl("Skift kamera",()=>{if(this.mainVisible(other)&&this.cfg.elementSettings?.[other]?.fullscreen!==false)this.focus(other)}).dataset.action="switch";
      addControl("Billed-i-billed",()=>{
        this.hideCameraInset=!this.hideCameraInset;
        this.layout();
      }).dataset.action="inset";
      addControl("× Luk",()=>this.focus(id)).dataset.action="close";
      el.append(toolbar);
    }
    if(toolbar){
      toolbar.querySelector('[data-action="surveillance"]').hidden=!focused||!canReview(this,Number(id.slice(1)));
      toolbar.hidden=!area||this.previewMode||small;
      toolbar.classList.toggle("wall-camera-compact",!focused);
      const admin=this._hass.user?.is_admin;
      const galleryAllowed=admin||(this.cfg.captureAllowGallery==="yes"&&String(this.cfg.captureUsers||"").split(",")
        .some(user=>user.trim()===this._hass.user?.id));
      toolbar.querySelector('[data-action="gallery"]').hidden=!galleryAllowed;
      toolbar.querySelector('[data-action="today"]').hidden=!focused||!galleryAllowed;
      toolbar.querySelector('[data-action="rewind"]').hidden=!focused||!galleryAllowed||
        (!admin&&this.cfg.captureAllowPlayback!=="yes")||this.cfg["rewind"+id.slice(1)]!=="yes";
      const snapshot=toolbar.querySelector('[data-action="snapshot"]');
      snapshot.hidden=focused||!el.querySelector('[data-capture-action="snapshot"]');
      toolbar.querySelector('[data-action="expand"]').hidden=focused||settings.fullscreen===false;
      toolbar.querySelector('[data-action="close"]').hidden=!focused;
      const other=id==="c0"?"c1":"c0";
      toolbar.querySelector('[data-action="switch"]').hidden=!focused||!visible.includes(other)||
        this.cfg.elementSettings?.[other]?.fullscreen===false;
      const insetControl=toolbar.querySelector('[data-action="inset"]');
      insetControl.hidden=!focused||!canInset;
      insetControl.setAttribute("aria-pressed",String(!!inset));
      insetControl.title=inset?"Skjul det lille kamerabillede":"Vis det lille kamerabillede";
      const video=activeVideo(el);
      if(area&&!focused&&video&&!video.muted)video.muted=true;
      const quality=toolbar.querySelector(".wall-camera-quality");
      quality.textContent="";
      quality.hidden=!quality.textContent;
      const audio=toolbar.querySelector('[data-action="audio"]');
      audio.hidden=!focused;
      audio.disabled=!video;
      audio.setAttribute("aria-pressed",String(!!video&&!video.muted));
    }
    const capture=el.querySelector(".capture-tools");
    if(capture){capture.hidden=!focused;capture.syncStatus?.()}
    const diagnostics=el.querySelector(".camera-diag"),metrics=el.querySelector(".camera-metrics");
    if(diagnostics)diagnostics.hidden=!focused;
    const restart=el.querySelector(".camera-restart");if(restart)restart.hidden=!focused;
    if(!focused&&metrics){metrics.hidden=true;diagnostics?.setAttribute("aria-expanded","false")}
  }
  const widgets=this.shadowRoot.querySelectorAll(".ha-widget");
  for(const el of widgets){
    const index=Number(el.dataset.widgetIndex), widget=this.cfg.widgets[index];
    const focused=this.mode==="widget:"+index;
    el.classList.toggle("element-fade",!!widget.fade);
    const fixed=area&&(widget.kind==="wall-status"||widget===area.footer);
    el.hidden=!this.scheduledVisible(widget)||this.mode!=="normal"&&!focused&&!fixed;
    if(focused)this.positionWidget(el,{...focusBox,z:widget.z});
    else this.positionWidget(el,widget);
    const button=el.querySelector(".widget-fullscreen");
    if(button){
      const label=focused?"Luk fuld skærm":widget.kind==="calendar"&&el.hasAttribute("data-morning-summary")?"Åbn kalender":"Udvid widget til fuld skærm";
      button.textContent=focused?"↙":"⛶";
      button.title=label;
      button.setAttribute("aria-label",label);
    }
    if(widget.kind==="news")el.style.setProperty("--widget-news-travel",el.clientWidth+"px");
  }
  this.surveillance?.refresh();
  this.afterLayout?.(width,height,fitted);
}

async mountLovelace(el,config){
  if(el.lovelaceMounting||!el.isConnected)return;
  el.lovelaceMounting=true;el.lovelaceAttempt=Date.now();el.lovelaceConfig=config;
  try{
    const card=await buildCard(this._hass,config);
    if(!el.isConnected)return;
    card.hass=this._hass;
    el.replaceChildren(card);
    el.lovelaceCard=card;el.lovelaceHass=this._hass;
    card.style.maxWidth="100%";card.style.minWidth="0";
    this.debug("lovelace_mount",config?.type?.startsWith("custom:")?"custom_attached":"native_attached");
  }catch(error){
    if(el.isConnected)this.debug("lovelace_mount",errorKind(error));
    if(el.isConnected)el.textContent=config?.type?.startsWith("custom:")?
      "Custom Lovelace-kortet kunne ikke indlæses. Kontrollér kortets ressourcer og understøttelse af WebView 96.":
      "Lovelace-kortet kunne ikke indlæses. Kontrollér korttype og konfiguration.";
    if(el.isConnected){const retry=document.createElement("button");retry.textContent="Prøv igen";retry.onclick=()=>this.mountLovelace(el,config);el.append(retry)}
  }finally{el.lovelaceMounting=false}
}
async widgetHistory(el){if(this.previewMode||el.dataset.loading||Date.now()-Number(el.dataset.checked||0)<300000)return;el.dataset.loading="1";el.dataset.checked=String(Date.now());const chart=el.querySelector(".widget-history"),hours=Number(el.dataset.hours),end=new Date(),start=new Date(end.getTime()-hours*3600000);try{const result=await this._hass.callWS({type:"history/history_during_period",start_time:start.toISOString(),end_time:end.toISOString(),entity_ids:[el.dataset.entity],minimal_response:true,no_attributes:true});if(!el.isConnected)return;const rows=Array.isArray(result[el.dataset.entity])?result[el.dataset.entity]:[],points=rows.map(r=>({x:typeof r.lu==="number"?r.lu*1000:Date.parse(r.last_updated||r.last_changed),y:Number(r.s??r.state),raw:r.s??r.state})).filter(p=>p.raw!=null&&String(p.raw).trim()&&Number.isFinite(p.x)&&Number.isFinite(p.y)).sort((a,b)=>a.x-b.x);if(points.length<2){chart.textContent="Utilstrækkelig historik";return}const sample=points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/240))===0||i===points.length-1),lo=sample.reduce((a,p)=>Math.min(a,p.y),Infinity),hi=sample.reduce((a,p)=>Math.max(a,p.y),-Infinity),ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),line=document.createElementNS(ns,"polyline");svg.setAttribute("viewBox","0 0 240 64");svg.style.width="100%";line.setAttribute("points",sample.map(p=>Math.max(0,Math.min(240,(p.x-start.getTime())/(hours*3600000)*240))+","+(60-(hi===lo?28:(p.y-lo)/(hi-lo)*56))).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#9cd5ff");line.setAttribute("stroke-width","2");svg.append(line);const caption=document.createElement("small");caption.textContent=hours+" t · "+lo.toFixed(1)+" – "+hi.toFixed(1);chart.replaceChildren(svg,caption)}catch{chart.textContent="Historik utilgængelig"}finally{delete el.dataset.loading}}
refreshMotionNotice(){
  const stage=this.shadowRoot.querySelector(".stage");
  if(!stage)return;
  const previous=stage.querySelector(".wall-motion-notice");
  const widget=this.cfg.widgets?.find(item=>item.kind==="wall-status");
  if(!this.wallLayout||this.mode!=="normal"||this.previewMode||this.studioRequested||
    widget?.wallMotionAlert===false||stage.querySelector("dialog[open]")||this.shadowRoot.querySelector(".editor")){
    previous?.remove();return;
  }
  for(const slot of [0,1]){
    const id="c"+slot, state=this._hass.states["binary_sensor.tiny_liveboard_camera_"+(slot+1)+"_motion"];
    const entity=this.cfg["captureRtsp"+slot]?"camera.tiny_liveboard_direct_"+slot:this.cfg["camera"+slot];
    const age=Date.now()-Date.parse(state?.last_changed||"");
    const key=slot+"/"+state?.last_changed;
    if(!this.mainVisible(id)||!entity||state?.state!=="on"||state.attributes.camera!==entity||
      !Number.isFinite(age)||age<0||age>20000||this.dismissedWallMotion?.[slot]===key)continue;
    if(previous?.dataset.event===key)return;
    previous?.remove();
    const card=document.createElement("aside");card.className="wall-motion-notice";
    card.dataset.event=key;card.setAttribute("role","status");
    const title=document.createElement("strong"), actions=document.createElement("div");
    const name=this.cfg.elementSettings?.[id]?.title||componentNames[id];
    title.textContent="Bevægelse · "+name;
    const action=(label,fn)=>{const control=document.createElement("button");control.type="button";control.textContent=label;control.className="wall-button";control.onclick=fn;actions.append(control)};
    if(this.cfg.elementSettings?.[id]?.fullscreen!==false)action("Se kamera",()=>{card.remove();this.focus(id)});
    action("Afvis",()=>{this.dismissedWallMotion??={};this.dismissedWallMotion[slot]=key;card.remove()});
    card.append(title,actions);stage.append(card);
    return;
  }
  previous?.remove();
}
refresh(){if(document.hidden&&!this.previewMode)return;this.syncSchedules();this.cameras?.forEach(c=>c.refresh?.());this.refreshMotionNotice();refreshCameraStandby(this);if(this.wallLayout)for(const id of ["c0","c1"]){
  const camera=this.shadowRoot.querySelector("#"+id);
  if(!camera)continue;
  camera.dataset.live=String((camera.querySelector(".camera-status")?.textContent||"").startsWith("LIVE"));
  if(id!==this.mode){
    const video=activeVideo(camera);
    if(video&&!video.muted)video.muted=true;
  }
}if(this.mode==="c0"||this.mode==="c1")this.shadowRoot.querySelector("#"+this.mode+" .capture-tools")?.syncStatus?.();if(!this.shadowRoot?.querySelector(".date"))return;this.refreshNewsWidgets();this.refreshAgendaWidgets();this.refreshGoogleBusy();const q=s=>this.shadowRoot.querySelector(s),d=new Date(),zone=this._hass.config?.time_zone||"UTC";
q(".board").style.filter=nightFilter(this.cfg,d,zone);
const compact=this.clientWidth<600;q(".date").textContent=d.toLocaleDateString("da-DK",compact?{day:"numeric",month:"short",timeZone:zone}:{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:zone})+"  "+d.toLocaleTimeString("da-DK",{hour:"2-digit",minute:"2-digit",timeZone:zone});for(const el of this.shadowRoot.querySelectorAll(".ha-widget")){if(el.dataset.kind==="wall-radar"){this.updateRadarCard(el);continue}if(el.hidden)continue;const st=this._hass.states[el.dataset.entity];if(el.dataset.kind==="lovelace"){
  const content=el.querySelector(".widget-content"),card=content.lovelaceCard;
  if(el.hidden)continue;
  if(!card&&content.lovelaceConfig&&!content.lovelaceMounting&&Date.now()-Number(content.lovelaceAttempt||0)>60000){void this.mountLovelace(content,content.lovelaceConfig);continue}
  if(card&&content.lovelaceHass!==this._hass)try{card.hass=this._hass;content.lovelaceHass=this._hass}catch{
    this.debug("lovelace_update","failed");
    content.lovelaceCard=null;content.lovelaceAttempt=Date.now();content.textContent="Lovelace-kortet kunne ikke opdateres på denne browser.";
  }
  continue;
}if(WALL_KINDS.includes(el.dataset.kind)){
  if(el.hidden)continue;
  const widget=this.wallWidget(this.cfg.widgets[Number(el.dataset.widgetIndex)]);
  const body=el.querySelector(".widget-content");
  if(widget.kind==="wall-status")paintWallStatus(body,this,widget);
  else if(widget.kind==="wall-time-profiles")paintTimeProfiles(body,this);
  else if(widget.kind==="wall-morning-controls")this.updateMorningControls(el,this.cfg.widgets[Number(el.dataset.widgetIndex)]);
  else if(body.wallData!==this.wallTileKey(widget)){
    body.wallData=this.wallTileKey(widget);body.replaceChildren();paintWallTile(body,this,widget);
  }
  continue;
}if(["news","calendar","text","image","clock"].includes(el.dataset.kind)){
  if(el.dataset.kind==="image")el.querySelector(".widget-content")?.refreshFrame?.();
  if(!el.hidden&&el.dataset.kind==="clock")this.refreshWidgetClock(el.querySelector(".widget-content"),this.cfg.widgets[Number(el.dataset.widgetIndex)]);
  continue;
}const widget=this.cfg.widgets[Number(el.dataset.widgetIndex)];
const fallbackIcon={state:"information-outline",toggle:"toggle-switch-outline",button:"gesture-tap-button",brightness:"brightness-6",temperature:"thermometer",history:"chart-line",gauge:"gauge"};
const configuredIcon=widget.icon||st?.attributes?.icon;
const icon=/^mdi:[a-z0-9-]+$/.test(configuredIcon||"")?configuredIcon:"mdi:"+fallbackIcon[el.dataset.kind];
const glyph=el.firstChild.firstChild;
if(glyph.getAttribute("icon")!==icon)glyph.setAttribute("icon",icon);
el.firstChild.lastChild.textContent=el.dataset.title||st?.attributes?.friendly_name||el.dataset.entity;el.querySelector("strong").textContent=st?st.state+(st.attributes?.unit_of_measurement?" "+st.attributes.unit_of_measurement:""):"Ikke tilgængelig";const meter=el.querySelector("meter");if(meter){const n=Number(st?.state);meter.hidden=!Number.isFinite(n)||!st?.state?.trim();if(!meter.hidden)meter.value=n}if(!el.hidden&&el.dataset.kind==="history")this.widgetHistory(el);const slider=el.querySelector('input[type="range"]');if(slider&&!slider.dataset.busy){const light=el.dataset.kind==="brightness",a=st?.attributes||{},valid=!!st&&!["unknown","unavailable"].includes(st.state)&&(light?el.dataset.entity.startsWith("light.")&&Array.isArray(a.supported_color_modes)&&a.supported_color_modes.some(m=>!["onoff","unknown"].includes(m)):el.dataset.entity.startsWith("climate.")&&Number.isFinite(a.temperature)&&Number.isFinite(a.min_temp)&&Number.isFinite(a.max_temp)&&a.max_temp>a.min_temp);slider.disabled=!valid;if(valid&&this.shadowRoot.activeElement!==slider){slider.min=light?0:a.min_temp;slider.max=light?100:a.max_temp;slider.step=light?1:(Number(a.target_temp_step)>0?a.target_temp_step:0.5);slider.value=light?(st.state==="off"?0:Math.round((a.brightness??0)*100/255)):a.temperature;el.querySelector("output").textContent=slider.value+(light?" %":"°")}}}}

openStudio(){
  this.surveillance?.close();
  if(!this._hass.user?.is_admin||this.studioOpening||this.shadowRoot.querySelector(".editor"))return;
  if(this.profileName&&!this.studioRequested){
    location.assign("/tiny-liveboard-studio");
    return;
  }
  const status=this.shadowRoot.querySelector(".studio-opening");
  status.textContent="Åbner Studio…";
  debugEvent("studio","studio_open","started");
  this.studioOpening=true;
  this.invalidateGoogleBusy();
  requestAnimationFrame(()=>setTimeout(async()=>{
    if(!this.isConnected||!status.isConnected){this.studioOpening=false;return}
    try{
      let local=null;
      try{
        const id=deviceId();
        const state=await this._hass.callWS({type:"tiny_liveboard/local_layout",device:id});
        if(state)local={...state,device:id};
      }catch(error){
        if(error?.code!=="unauthorized")throw error;
      }
      if(!this.isConnected||!status.isConnected)return;
      this.editor(local);
      debugEvent("studio","studio_open","ready");
      this.studioError="";
      status.textContent="";
    }catch(error){
      debugEvent("studio","studio_open",errorKind(error));
      const editor=this.shadowRoot.querySelector(".editor");
      editor?.dispose?.();
      editor?.remove();
      this.studioError=(error.name||"Error")+" ved Studio-opstart";
      status.textContent="Studio "+frontendVersion+" kunne ikke åbnes ("+this.studioError+"). Tryk på Studio for at prøve igen.";
      this.displayConnection?.measure();
      console.error("Tiny LiveBoard Studio:",this.studioError);
    }finally{this.studioOpening=false}
  },0));
}
editor(local){if(!this._hass.user?.is_admin||this.profileName||this.shadowRoot.querySelector(".editor"))return;const e=document.createElement("div");e.className="editor";e.tabIndex=-1;e.addEventListener("keydown",event=>{if(event.target.matches("input,textarea,select")||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=="z")return;event.preventDefault();event.shiftKey?restore(redoStack,undoStack):restore(undoStack,redoStack)});const title=document.createElement("h2");title.textContent="Tiny LiveBoard Studio";e.append(title);const inputs={};const themeLibrary=Object.assign(Object.create(null),cloneConfig(this.cfg.themeLibrary||{}));
try{
  const old=JSON.parse(localStorage.getItem("tiny-liveboard-themes")||"{}");
  for(const [name,theme] of Object.entries(old).slice(0,30)){
    if(!hasOwn(themeLibrary,name)&&theme&&typeof theme==="object"&&!Array.isArray(theme)){
      themeLibrary[name]=Object.fromEntries(Object.entries(theme).filter(([,v])=>["string","number"].includes(typeof v)));
    }
  }
}catch{}
const themePanel=document.createElement("div");
const cameraSources=document.createElement("div");
const newsSources=document.createElement("div");
const newsDisplay=document.createElement("div");
themeControls(themePanel,inputs,this.cfg,themeLibrary);const mediaSettings=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent='Kameraoptagelse (administrator)';mediaSettings.append(legend);for(const [key,label] of [['capture0','Kamera 1'],['capture1','Kamera 2']]){const l=document.createElement('label'),v=document.createElement('select');l.textContent=label;for(const [value,name] of [['no','Deaktiveret'],['yes','Aktiveret']]){const o=document.createElement('option');o.value=value;o.textContent=name;v.append(o)}v.value=this.cfg[key]||'no';inputs[key]=v;l.append(v);mediaSettings.append(l)}const ml=document.createElement('label'),mv=document.createElement('input');ml.textContent='Maks. optagelse (minutter)';mv.type='number';mv.min=1;mv.max=60;mv.value=this.cfg.captureMinutes||30;inputs.captureMinutes=mv;ml.append(mv);mediaSettings.append(ml);const rl=document.createElement('label'),rv=document.createElement('input');rl.textContent='Automatisk sletning efter dage (0 = aldrig)';rv.type='number';rv.min=0;rv.max=365;rv.value=this.cfg.captureRetention||0;inputs.captureRetention=rv;rl.append(rv);mediaSettings.append(rl);const quotaLabel=document.createElement("label"),quota=document.createElement("input");quotaLabel.textContent="Lagergrænse i GiB (0 = ingen, ældste ulåste filer slettes hver time)";quota.type="number";quota.min=0;quota.max=10000;quota.value=this.cfg.captureQuotaGB||0;inputs.captureQuotaGB=quota;quotaLabel.append(quota);mediaSettings.append(quotaLabel);for(let i=0;i<2;i++){const l=document.createElement("label"),v=document.createElement("input");l.textContent="Kamera "+(i+1)+" – go2rtc RTSP (valgfri, uden loginoplysninger)";v.placeholder="rtsp://go2rtc:8554/stream";v.value=this.cfg["captureRtsp"+i]||"";inputs["captureRtsp"+i]=v;l.append(v);mediaSettings.append(l)}const rollingOptions=document.createElement("fieldset");
const rollingTitle=document.createElement("legend");
rollingTitle.textContent="Rullende arkiv · op til 24 timer";
rollingOptions.append(rollingTitle);
for(const slot of [0,1]){
  const key="rewind"+slot,label=document.createElement("label"),select=document.createElement("select");
  label.textContent="Tilbagespoling for kamera "+(slot+1);
  select.add(new Option("Fra","no"));select.add(new Option("Til","yes"));
  select.value=this.cfg[key]||"no";inputs[key]=select;label.append(select);rollingOptions.append(label);
}
const rewindQuota=document.createElement("input"),rewindLabel=document.createElement("label");
rewindLabel.textContent="Samlet lager til rullende arkiv (GiB)";
rewindQuota.type="number";rewindQuota.min=1;rewindQuota.max=128;rewindQuota.value=this.cfg.rewindQuotaGB||8;
inputs.rewindQuotaGB=rewindQuota;rewindLabel.append(rewindQuota);rollingOptions.append(rewindLabel);
const rewindHelp=document.createElement("p");
rewindHelp.textContent="Gem som fælles datakilder for at starte optagelsen. Video gemmes cirka hvert minut. Ældste dele udløber efter 24 timer eller tidligere ved lagergrænsen.";
rollingOptions.append(rewindHelp);mediaSettings.append(rollingOptions);
const users=document.createElement("input");users.value=this.cfg.captureUsers||"";users.placeholder="HA bruger-ID, kommasepareret";inputs.captureUsers=users;mediaSettings.append(document.createTextNode("Tillad vægpanelbrugere (bruger-ID)"),users);this._hass.callWS({type:"config/auth/list"}).then(list=>{if(!Array.isArray(list))return;const select=document.createElement("select");select.multiple=true;for(const u of list.filter(u=>u.is_active&&!u.system_generated)){const o=new Option(u.name||u.id,u.id);o.selected=users.value.split(",").map(x=>x.trim()).includes(u.id);select.add(o)}select.onchange=()=>{users.value=Array.from(select.selectedOptions,o=>o.value).join(",");users.dispatchEvent(new Event("change",{bubbles:true}))};users.after(select)}).catch(()=>{});for(const [key,label] of [["captureAllowSnapshot","Tillad snapshot"],["captureAllowRecord","Tillad optagelse"],["captureAllowGallery","Åbn mediegalleri"],["captureAllowPlayback","Afspil og hent medier"],["captureAllowDelete","Slet medier"],["captureAllowLock","Lås og oplås medier"]]){const l=document.createElement("label"),v=document.createElement("select");v.add(new Option("Nej","no"));v.add(new Option("Ja","yes"));v.value=this.cfg[key]||"no";inputs[key]=v;l.append(label,v);mediaSettings.append(l)}e.append(mediaSettings);const motionSettings=document.createElement("fieldset");const mh=document.createElement("legend");mh.textContent="Tiny Motion Engine (global kamerakonfiguration)";motionSettings.append(mh);for(let i=0;i<2;i++){const heading=document.createElement("h4");heading.textContent="Kamera "+(i+1);motionSettings.append(heading);const method=document.createElement("select");for(const [value,label] of [["video","Tiny Motion (video)"],["external","Kamera / Frigate sensor"]]){const o=document.createElement("option");o.value=value;o.textContent=label;method.append(o)}method.value=this.cfg["motionMethod"+i]||"video";inputs["motionMethod"+i]=method;motionSettings.append(method);const sensor=document.createElement("select");const empty=document.createElement("option");empty.value="";empty.textContent="Vælg bevægelsessensor";sensor.append(empty);for(const id of Object.keys(this._hass.states).filter(x=>x.startsWith("binary_sensor.")).sort()){const o=document.createElement("option");o.value=id;o.textContent=this._hass.states[id].attributes.friendly_name+" ("+id+")";sensor.append(o)}sensor.value=this.cfg["motionSensor"+i]||"";inputs["motionSensor"+i]=sensor;motionSettings.append(sensor);for(const [key,label,def,min,max] of [["motion","Bevægelsesregistrering","no"],["motionSnapshot","Automatisk snapshot","no"],["motionRecord","Automatisk optagelse","no"],["motionSensitivity","Følsomhed",65,1,100],["motionFps","Analyse FPS",2,1,5],["motionPre","Føroptagelse (sek., 0 = fra)",0,0,30],["motionPost","Efteroptagelse (sek.)",20,5,120]]){const l=document.createElement("label");l.textContent=label;const v=document.createElement(min===undefined?"select":"input");if(min===undefined){for(const [value,name] of [["no","Fra"],["yes","Til"]]){const o=document.createElement("option");o.value=value;o.textContent=name;v.append(o)}}else{v.type="number";v.min=min;v.max=max}v.value=this.cfg[key+i]??def;inputs[key+i]=v;l.append(v);motionSettings.append(l)}for(const [key,label] of [["motionZones","Registreringszoner"],["motionExclude","Ekskluderingszoner"]]){const l=document.createElement("label"),v=document.createElement("input");l.textContent=label+" (x,y,bredde,højde i %)";v.value=this.cfg[key+i]||"[]";v.placeholder="[[0,0,50,100]]";inputs[key+i]=v;l.append(v);const edit=document.createElement("button");edit.type="button";edit.textContent="Tegn zoner";edit.onclick=()=>this.editMotionZones(i,v,key==="motionExclude");l.append(edit);motionSettings.append(l)}}const history=document.createElement("button");history.textContent="Bevægelseshistorik";history.onclick=async()=>{try{const items=await this._hass.callWS({type:"tiny_liveboard/motion_history"});const d=document.createElement("dialog");d.className="news-reader";const close=document.createElement("button");close.textContent="Luk";close.onclick=()=>d.close();d.append(close);for(const item of items){const p=document.createElement("p");p.textContent=new Date(item.time*1000).toLocaleString("da-DK")+" · "+item.camera+" · "+item.level.toFixed(1)+"%";d.append(p)}if(!items.length)d.append(document.createTextNode("Ingen registreret bevægelse"));d.addEventListener("close",()=>d.remove(),{once:true});this.shadowRoot.append(d);d.showModal()}catch(e){history.title=e.message}};motionSettings.append(history);e.append(motionSettings);const host=document.createElement("input");host.type="url";host.placeholder="http://go2rtc-host:1984";host.value=this.cfg.go2rtc||"";inputs.go2rtc=host;const hostLabel=document.createElement("label");hostLabel.textContent="Eksisterende go2rtc-server ";hostLabel.append(host);cameraSources.append(hostLabel);const discover=document.createElement("button");discover.textContent="Hent eksisterende streams";const status=document.createElement("span");cameraSources.append(discover,status);const cameraGroups=[0,1].map(i=>details("Kamera "+(i+1)));
cameraSources.append(...cameraGroups);
const previews=[];e.dispose=()=>previews.forEach(c=>c?.close());for(let i=0;i<2;i++){const label=document.createElement("label"),sel=document.createElement("select");sel.add(new Option("HA-kamera / manuel adresse",""));if(this.cfg["streamName"+i])sel.add(new Option(this.cfg["streamName"+i],this.cfg["streamName"+i]));sel.value=this.cfg["streamName"+i]||"";inputs["streamName"+i]=sel;label.textContent="go2rtc-stream";label.append(sel);const preview=document.createElement("button");preview.textContent="Forhåndsvis";const frame=document.createElement("div");frame.style.cssText="position:relative;width:min(240px,100%);aspect-ratio:16/9";frame.innerHTML="<video autoplay muted playsinline style=\"width:100%;height:100%;object-fit:contain\"></video><span class=\"camera-status\"></span>";preview.onclick=()=>{previews[i]?.close();if(!sel.value&&!inputs["stream"+i]?.value&&inputs["camera"+i]?.value){previews[i]=this.nativeCamera(frame,inputs["camera"+i].value);previews[i].connect();return}try{previews[i]=new CameraEngine(frame,sel.value?streamURL(host.value,sel.value):inputs["stream"+i]?.value,()=>{frame.style.aspectRatio=String(previews[i].ratio)});previews[i].connect()}catch{status.textContent="Ugyldig adresse"}};cameraGroups[i].append(label,preview,frame)}discover.onclick=async()=>{discover.disabled=true;try{const names=await discoverStreams(host.value);for(let i=0;i<2;i++){const sel=inputs["streamName"+i],old=sel.value;sel.replaceChildren(new Option("HA-kamera / manuel adresse",""));for(const name of names)sel.add(new Option(name,name));if(names.includes(old))sel.value=old}status.textContent=names.length+" streams fundet"}catch(err){status.textContent="Kunne ikke hente streams (netværk, CORS eller TLS)"}finally{discover.disabled=false}};for(const [key,domain] of [["camera0","camera"],["camera1","camera"]]){const label=document.createElement("label");label.textContent="Home Assistant-kamera";const sel=document.createElement("select");sel.add(new Option("Vælg",""));for(const id of Object.keys(this._hass.states).filter(x=>x.startsWith(domain+".")))sel.add(new Option(id,id));const current=this.cfg[key]||"";
if(current&&!Array.from(sel.options).some(option=>option.value===current))sel.add(new Option(current+" · utilgængelig",current));
sel.value=current;inputs[key]=sel;label.append(sel);cameraGroups[Number(key.slice(-1))].querySelector("summary").after(label)}for(let i=0;i<2;i++){const label=document.createElement("label"),field=document.createElement("input");label.textContent="Manuel go2rtc WebSocket-adresse";field.type="url";field.placeholder="wss://host/api/ws?src=camera";field.value=this.cfg["stream"+i]||"";inputs["stream"+i]=field;label.append(field);const advanced=details("Avanceret forbindelse");advanced.append(label);cameraGroups[i].append(advanced)}
cameraGroups[0].open=true;
const input=document.createElement("input");input.value=this.cfg.news||"";input.placeholder="Tekst når der ingen nyheder er";input.setAttribute("aria-label",input.placeholder);newsDisplay.append(input);const customFeeds=document.createElement("textarea");customFeeds.value=this.cfg.customNewsFeeds||"";customFeeds.placeholder="Navn | https://eksempel.dk/rss";customFeeds.rows=4;inputs.customNewsFeeds=customFeeds;const customFeedLabel=document.createElement("label");customFeedLabel.textContent="Egne RSS-, Atom- eller nyhedssider med artikelmetadata (navn | HTTPS-adresse)";customFeedLabel.append(customFeeds);newsSources.append(customFeedLabel);
const calendarLabel=document.createElement("label");
calendarLabel.textContent="Home Assistant-kalendere · vælg op til 8";
const calendarPicker=document.createElement("select");
calendarPicker.multiple=true;
calendarPicker.size=4;
const savedCalendars=String(this.cfg.calendars||"").split(/[\s,]+/).filter(Boolean);
for(const id of [...new Set([...savedCalendars,...Object.keys(this._hass.states).filter(id=>id.startsWith("calendar."))])].sort()){
  calendarPicker.add(new Option(this._hass.states[id]?.attributes?.friendly_name||id,id,false,savedCalendars.includes(id)));
}
const calendarValue=document.createElement("input");
calendarValue.type="hidden";
calendarValue.value=savedCalendars.join(",");
const calendarWriteLabel=document.createElement("label");
calendarWriteLabel.textContent="Standardkalender til nye aftaler";
const calendarWrite=document.createElement("select");
calendarWriteLabel.append(calendarWrite);
inputs.calendarWrite=calendarWrite;
const refreshWriteCalendar=preferred=>{
  calendarWrite.replaceChildren(new Option("Vælg i kalenderen",""));
  for(const id of calendarValue.value.split(",").filter(Boolean))
    calendarWrite.add(new Option(this._hass.states[id]?.attributes?.friendly_name||id,id));
  calendarWrite.value=[...calendarWrite.options].some(option=>option.value===preferred)?preferred:"";
};
refreshWriteCalendar(this.cfg.calendarWrite||"");
calendarPicker.onchange=()=>{
  calendarValue.value=[...calendarPicker.selectedOptions].slice(0,8).map(option=>option.value).join(",");
  for(const option of calendarPicker.options)option.selected=calendarValue.value.split(",").includes(option.value);
  refreshWriteCalendar(calendarWrite.value);
  calendarValue.dispatchEvent(new Event("change",{bubbles:true}));
};
inputs.calendars=calendarValue;
calendarLabel.append(calendarPicker,calendarValue);
const sources=["DR","TV 2","TV2 ØST","Kalundborg","P4 Sjælland","Lokale medier","Ekstra Bladet","B.T.","Politiken","Berlingske","Jyllands-Posten","Information","TV 2 Fyn","TV 2 Nord","TV 2 Østjylland","TV MIDTVEST","TV SYD","SN.dk","Version2","Ingeniøren","Computerworld","Recordere.dk","Videnskab.dk","Politiet","Via Ritzau","BeredskabsInfo","Danmarks Statistik","DR Politik","DR Indland","DR Udland","DR Viden"];const sourceCatalog=document.createElement("fieldset");sourceCatalog.innerHTML="<legend>Danske nyhedskilder</legend>";newsSources.append(sourceCatalog);const sourceSearch=document.createElement("input");sourceSearch.placeholder="Find nyhedskilde";sourceCatalog.append(sourceSearch);const groups={"Landsdækkende":["DR","TV 2","Ekstra Bladet","B.T.","Politiken","Berlingske","Jyllands-Posten","Information"],"Lokale og regionale":["TV2 ØST","Kalundborg","P4 Sjælland","Lokale medier","TV 2 Fyn","TV 2 Nord","TV 2 Østjylland","TV MIDTVEST","TV SYD","SN.dk"],"Teknologi og videnskab":["Version2","Ingeniøren","Computerworld","Recordere.dk","Videnskab.dk"],"Myndigheder og presse":["Politiet","Via Ritzau","BeredskabsInfo","Danmarks Statistik"],"DR emner":["DR Politik","DR Indland","DR Udland","DR Viden"]};const checks=[];for(const [category,names] of Object.entries(groups)){const group=document.createElement("details");const summary=document.createElement("summary");summary.textContent=category;group.append(summary);const toggle=document.createElement("button");toggle.type="button";toggle.textContent="Vælg / fravælg alle";toggle.onclick=()=>{const fields=[...group.querySelectorAll("input[type=checkbox]")];const value=fields.some(x=>!x.checked);fields.forEach(x=>{x.checked=value})};group.append(toggle);for(const name of names){const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=(this.cfg.sources??sources.slice(0,4)).includes(name);label.dataset.sourceName=name.toLocaleLowerCase("da-DK");label.append(check,this.newsBadge({source:name}),document.createTextNode(name+" · "+(this.newsStatus?.[name]?.ok===true?"OK":this.newsStatus?.[name]?.ok===false?"Utilgængelig":"Ikke kontrolleret")));group.append(label);checks[sources.indexOf(name)]=check}sourceCatalog.append(group)}sourceSearch.oninput=()=>{const q=sourceSearch.value.toLocaleLowerCase("da-DK");for(const label of sourceCatalog.querySelectorAll("[data-source-name]"))label.hidden=!label.dataset.sourceName.includes(q);for(const group of sourceCatalog.querySelectorAll("details")){group.hidden=![...group.querySelectorAll("[data-source-name]")].some(x=>!x.hidden);group.open=!!q&&!group.hidden}};
for(const [key,title,def] of [["newsColor","Nyhedsfarve","#174e85"],["breakingColor","Breaking-farve","#ffda19"],["newsSpeed","Mindste sekunder pr. gennemløb","60"]]){const label=document.createElement("label"),field=document.createElement("input");label.textContent=title+" ";field.type=key==="newsSpeed"?"number":"color";field.value=this.cfg[key]||def;if(key==="newsSpeed"){field.min=10;field.max=300}inputs[key]=field;label.append(field);newsDisplay.append(label)}const settings=document.createElement("fieldset");settings.innerHTML="<legend>Layout og kiosk</legend>";e.append(settings);const auto=document.createElement("input");auto.type="number";auto.min=0;auto.max=3600;auto.value=this.cfg.autoReturn||0;inputs.autoReturn=auto;const al=document.createElement("label");al.textContent="Automatisk retur (sekunder, 0 = fra) ";al.append(auto);settings.append(al);const formatLabel=document.createElement("label"),screenFormat=document.createElement("select");
formatLabel.textContent="Skærmformat ";
screenFormat.add(new Option("Tilpas automatisk","auto"));
screenFormat.add(new Option("16:9","16:9"));
screenFormat.value=this.cfg.screenFormat==="16:9"?"16:9":"auto";
formatLabel.append(screenFormat);settings.append(formatLabel);inputs.screenFormat=screenFormat;
const scaleLabel=document.createElement("label"),screenScale=document.createElement("select");
scaleLabel.textContent="Tekst og betjening ";
for(const percent of [90,100,110,120,130,140,150])screenScale.add(new Option(percent+" %",String(percent)));
screenScale.value=String(this.cfg.screenScale||100);if(!screenScale.value)screenScale.value="100";
scaleLabel.append(screenScale);settings.append(scaleLabel);inputs.screenScale=screenScale;
const layout=document.createElement("div");layout.setAttribute("aria-label","Grænse for skærmens layout");layout.style.cssText="position:relative;aspect-ratio:16/9;max-width:960px;background:#081522;touch-action:pan-y";settings.append(layout);const defaults=defaultBoardBoxes(1,1,["c0","c1"]);
const defaultDraft=()=>{
  const stage=this.shadowRoot.querySelector(".stage");
  return {...defaults,...defaultBoardBoxes(stage.clientWidth,stage.clientHeight,["c0","c1"])};
};
let draft=cloneConfig(this.cfg.layout||defaultDraft());
let mainElements=cloneConfig(this.cfg.elementSettings||{});
let selection="c0";
const widgets=cloneConfig(Array.isArray(this.cfg.widgets)?this.cfg.widgets:[]);
const layerInputs=Object.fromEntries(Object.keys(defaults).map(id=>{
  const visible=document.createElement("input"),layer=document.createElement("input");
  visible.checked=this.cfg.visibility?.[id]!==false;
  layer.value=String(this.cfg.layers?.[id]??0);
  return [id,{visible,layer,sync:()=>{}}];
}));
const custom=document.createElement("input");
custom.type="checkbox";custom.checked=!!this.cfg.layout;
const cl=document.createElement("label");cl.append(custom,document.createTextNode(" Brug gemte kamerapositioner"));
const dockNews=document.createElement("input");
dockNews.type="hidden";dockNews.value=this.cfg.dockNews||"no";inputs.dockNews=dockNews;
const grid=document.createElement("select");
appendOptions(grid,[["0.1","0,1 %"],["1","1 %"],["5","5 %"]],"1");
const advancedLayout=details("Avanceret layout");
advancedLayout.append(cl,dockNews);
settings.append(advancedLayout);
const undoStack=[],redoStack=[];
let copiedDesign=null;
const multiSelection=new Set();
// Keep incomplete elements in local history, never in the published preview.
const editorState=()=>({selection,draft:cloneConfig(draft),config:capture(true),profiles:cloneConfig(profiles),screens:screenAssignments.value,schedules:schedules.value});
const snapshot=(state=editorState())=>{undoStack.push(state);if(undoStack.length>50)undoStack.shift();redoStack.length=0};
const restore=(from,to)=>{
  if(!from.length)return;
  to.push(editorState());
  const state=from.pop();
  const refocus=layout.contains(e.getRootNode().activeElement);
  selection=state.selection;
  applyProfile(state.config,false,state.draft);
  if(refocus)layout.querySelector('[data-selected="true"]')?.focus({preventScroll:true});
  for(const key of Object.keys(profiles))delete profiles[key];
  for(const [key,value] of Object.entries(state.profiles)){
    Object.defineProperty(profiles,key,{value,enumerable:true,writable:true,configurable:true});
  }
  refreshProfiles();screenAssignments.value=state.screens;schedules.value=state.schedules;drawSchedules();
  queuePreview();
};
const command=(title,action)=>{
  const btn=document.createElement("button");btn.type="button";btn.textContent=title;btn.onclick=action;return btn;
};
for(const id of Object.keys(defaults))advancedLayout.append(command("Gendan "+componentNames[id].toLowerCase(),()=>{
  if(!mainElements[id]?.removed)return;
  snapshot();delete mainElements[id].removed;layerInputs[id].visible.checked=true;
  selection=id;drawWidgets();queuePreview();
}));
const historyBar=document.createElement("div");historyBar.className="studio-history";
historyBar.append(command("↶ Fortryd",()=>restore(undoStack,redoStack)),command("↷ Gentag",()=>restore(redoStack,undoStack)));
for(const [label,action] of [
  ["Standardlayout",()=>{draft=defaultDraft();custom.checked=false}],
  ["Kameraer side om side",()=>{draft={c0:{x:1,y:1,w:48,h:98},c1:{x:51,y:1,w:48,h:98}};custom.checked=true}]
])advancedLayout.append(command(label,()=>{snapshot();action();drawWidgets()}));
const exportBtn=command("Eksportér layout",()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="tiny-liveboard-layout.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
const importBox=document.createElement("textarea");importBox.placeholder="Indsæt layout JSON";
advancedLayout.append(exportBtn,importBox,command("Importér layout",()=>{
  try{
    const value=JSON.parse(importBox.value);
    for(const id of Object.keys(defaults)){
      const b=value[id];
      if(!b||!["x","y","w","h"].every(k=>Number.isFinite(b[k]))||b.x<0||b.y<0||b.w<10||b.h<10||b.x+b.w>100||b.y+b.h>100)throw Error();
    }
    snapshot();draft=Object.fromEntries(Object.keys(defaults).map(id=>[id,value[id]]));custom.checked=true;drawWidgets();
  }catch{importBox.value="Ugyldigt layout"}
}));
const layerPanel=details("Lagoversigt"),layerList=document.createElement("div");
layerList.className="studio-layer-list";
layerPanel.open=true;layerPanel.append(layerList);
const widgetPanel=details("Tilføj element");widgetPanel.open=true;
settings.append(widgetPanel,layerPanel);
const widgetList=document.createElement("div"),widgetStatus=document.createElement("small");
const widgetLabel=widget=>widget.title||widget.card?.title||widget.card?.name||widgetKinds.find(([kind])=>kind===widget.kind)?.[1]||widget.entity||"HA-element";
const entries=()=>[
  ...Object.keys(defaults).filter(id=>!mainElements[id]?.removed).map(id=>({id,box:draft[id],settings:mainElements[id]||{},name:mainElements[id]?.title||componentNames[id],
    z:Number(layerInputs[id].layer.value),visible:layerInputs[id].visible.checked})),
  ...widgets.map((widget,index)=>({id:"w"+index,box:widget,settings:widget,name:widgetLabel(widget),z:widget.z,visible:!widget.hidden,index}))
];
const ordered=()=>entries().sort((a,b)=>a.z-b.z);
let displayedCameraBoxes;
const redraw=()=>{
  for(const item of entries()){
    const el=layout.querySelector('[data-element="'+item.id+'"]');
    if(!el)continue;
    const b=item.index===undefined?displayedCameraBoxes?.[item.id]||item.box:item.box;
    Object.assign(el.style,{left:b.x+"%",top:b.y+"%",width:b.w+"%",height:b.h+"%",zIndex:String(item.z+1)});
    el.dataset.selected=String(selection===item.id);
    el.setAttribute("aria-pressed",el.dataset.selected);
    el.dataset.inactive=String(!item.visible);
    el.dataset.locked=String(!!item.settings.locked);
  }
};
const reorder=(id,to)=>{
  const list=ordered(),index=list.findIndex(item=>item.id===id);
  if(index===-1||index===to||to<0||to>=list.length)return;
  snapshot();
  list.splice(to,0,list.splice(index,1)[0]);
  list.forEach((item,z)=>{
    if(item.index===undefined)layerInputs[item.id].layer.value=String(z);
    else widgets[item.index].z=z;
  });
  drawWidgets();queuePreview();
};
const chooseLayer=id=>{
  if(selection===id)return;
  selection=id;
  drawLayerInspector();redraw();
};
const editLayer=()=>{
  inspector.open=true;
  workspace.show("controls");
  inspector.scrollIntoView({block:"start"});
  inspector.querySelector("summary").focus({preventScroll:true});
};
const syncPosition=item=>{
  placement.position(item);
  for(const field of widgetList.querySelectorAll("[data-geometry]")){
    field.value=String(Math.round(item.box[field.dataset.geometry]*100)/100);
  }
};
const moveLayer=(key,step)=>{
  const active=entries().find(item=>item.id===selection);
  const patch=studioStep(active,key,step);
  if(!patch)return;
  snapshot();
  Object.assign(active.box,patch);
  if(active.index===undefined)custom.checked=true;
  displayedCameraBoxes=null;
  syncPosition(active);redraw();queuePreview();
};
const placement=studioPlacement(grid,{
  select:chooseLayer,edit:editLayer,move:moveLayer,
  layer:delta=>reorder(selection,ordered().findIndex(item=>item.id===selection)+delta)
});
const canvasItem=item=>{
  const el=document.createElement("div"),name=document.createElement("span"),handle=document.createElement("span");
  el.className="layout-element";el.dataset.element=item.id;
  name.textContent=item.name;name.className="layout-element-name";
  handle.className="layout-element-handle";handle.textContent="◢";handle.title="Tilpas størrelse";
  if(item.settings.kind==="news"&&item.box.y+item.box.h>=99.9){
    handle.classList.add("layout-handle-top");handle.textContent="◥";
  }
  el.append(name,handle);layout.append(el);
  el.tabIndex=item.visible?0:-1;
  el.setAttribute("role","button");
  el.setAttribute("aria-label",item.name+(item.settings.locked?" · låst":""));
  el.title="Piletaster flytter. Enter åbner indstillinger.";
  el.onfocus=()=>chooseLayer(item.id);
  el.onkeydown=event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.key==="Enter"||event.key===" "){
      event.preventDefault();editLayer();return;
    }
    if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();
    moveLayer(event.key,event.shiftKey?5:Number(grid.value));
  };
  el.onpointerdown=event=>{
    if(event.button!==0||!event.isPrimary)return;
    item=entries().find(current=>current.id===item.id)||item;
    const selected=selection!==item.id;
    chooseLayer(item.id);
    if(item.settings.locked)return;
    event.preventDefault();
    el.focus({preventScroll:true});
    el.setPointerCapture(event.pointerId);
    const b={...item.box},rect=layout.getBoundingClientRect(),x=event.clientX,y=event.clientY,resize=event.target===handle;
    const previousCustom=custom.checked,min=item.index===undefined?10:3;
    let beforeDrag;
    const guides=[];
    const clearGuides=()=>{for(const guide of guides)guide.remove();guides.length=0};
    const guide=(axis,value)=>{const line=document.createElement("div");line.style.cssText="position:absolute;pointer-events:none;z-index:1000;background:#62e8ff;box-shadow:0 0 4px #07111e;"+(axis==="x"?"top:0;bottom:0;width:1px;left:":"left:0;right:0;height:1px;top:")+value+"%";layout.append(line);guides.push(line)};
    el.onpointermove=move=>{
      if(move.pointerId!==event.pointerId)return;
      if(!beforeDrag){
        if(Math.hypot(move.clientX-x,move.clientY-y)<3)return;
        beforeDrag=editorState();if(item.index===undefined)custom.checked=true;
      }
      clearGuides();
      const step=move.shiftKey?5:(Number(grid.value)||1);
      const dx=(move.clientX-x)*100/Math.max(1,rect.width),dy=(move.clientY-y)*100/Math.max(1,rect.height);
      const snap=value=>Math.round(value/step)*step;
      if(resize){
        item.box.w=Math.max(min,Math.min(100-b.x,snap(b.w+dx)));
        if(item.settings.kind==="news"&&b.y+b.h>=99.9){
          item.box.h=Math.max(min,Math.min(100,snap(b.h-dy)));
          item.box.y=100-item.box.h;
        }else item.box.h=Math.max(min,Math.min(100-b.y,snap(b.h+dy)));
      }else{
        let left=snap(b.x+dx),top=snap(b.y+dy);
        // Nearby edges make adjacent elements easy to align. Alt switches to grid only.
        if(!move.altKey){
          for(const other of entries()){
            if(other.id===item.id||!other.visible)continue;
            for(const edge of [other.box.x,other.box.x+other.box.w]){
              if(Math.abs(left-edge)<1)left=edge;
              else if(Math.abs(left+b.w-edge)<1)left=edge-b.w;
            }
            for(const edge of [other.box.y,other.box.y+other.box.h]){
              if(Math.abs(top-edge)<1)top=edge;
              else if(Math.abs(top+b.h-edge)<1)top=edge-b.h;
            }
          }
        }
        item.box.x=Math.max(0,Math.min(100-b.w,left));
        item.box.y=Math.max(0,Math.min(100-b.h,top));
        if(!move.altKey){for(const axis of ["x","y"]){const size=axis==="x"?"w":"h",edges=[item.box[axis],item.box[axis]+item.box[size]/2,item.box[axis]+item.box[size]];const matches=new Set();for(const other of entries()){if(other.id===item.id||!other.visible)continue;for(const edge of [other.box[axis],other.box[axis]+other.box[size]/2,other.box[axis]+other.box[size]])if(edges.some(v=>Math.abs(v-edge)<.05))matches.add(edge)}for(const edge of matches)guide(axis,edge)}}
      }
      displayedCameraBoxes=null;syncPosition(item);redraw();queuePreview();
    };
    const finish=up=>{
      if(up.pointerId!==event.pointerId)return;
      clearGuides();
      el.onpointermove=el.onpointerup=el.onpointercancel=el.onlostpointercapture=null;
      if(!beforeDrag)return;
      const changed=["x","y","w","h"].some(key=>item.box[key]!==b[key]);
      if(up.type==="pointerup"&&changed)snapshot(beforeDrag);
      else {Object.assign(item.box,b);custom.checked=previousCustom}
      redraw();drawLayerInspector();queuePreview();
    };
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=finish;
    if(selected)widgetStatus.textContent=item.name+" valgt";
  };
};
const inspector=details("Elementindstillinger");inspector.open=true;inspector.append(widgetList);
settings.append(inspector);
const drawLayerInspector=()=>{
  layerList.replaceChildren();widgetList.replaceChildren();
  const sorted=ordered();
  const active=sorted.find(item=>item.id===selection);
  placement.sync(sorted,layout.dataset.interactive==="true"?null:active);
  for(const item of [...sorted].reverse()){
    const button=command((!item.visible?"◌ ":"")+(item.settings.locked?"🔒 ":"")+item.name,
      ()=>chooseLayer(item.id));
    button.setAttribute("aria-pressed",String(selection===item.id));button.draggable=true;
    const row=document.createElement("div"),handle=document.createElement("span");
    row.className="studio-layer-row";row.dataset.layer=item.id;
    handle.className="studio-layer-drag";handle.textContent="⠿";handle.title="Træk for at ændre lag";
    handle.setAttribute("aria-hidden","true");
    handle.onpointerdown=event=>{
      if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
      event.preventDefault();handle.setPointerCapture(event.pointerId);
      handle.onpointerup=up=>{
        const destination=[...layerList.children].find(layer=>{
          const bounds=layer.getBoundingClientRect();return up.clientY>=bounds.top&&up.clientY<=bounds.bottom;
        });
        if(destination)reorder(item.id,sorted.findIndex(layer=>layer.id===destination.dataset.layer));
      };
    };
    button.ondragstart=event=>event.dataTransfer.setData("text/plain",item.id);
    button.ondragover=event=>event.preventDefault();
    button.ondrop=event=>{event.preventDefault();reorder(event.dataTransfer.getData("text/plain"),sorted.findIndex(v=>v.id===item.id))};
    const pick=document.createElement("input");pick.type="checkbox";pick.checked=multiSelection.has(item.id);pick.disabled=!!item.settings.locked||!item.visible||(item.settings.kind==="news"&&item.box.y+item.box.h>=99.9);pick.setAttribute("aria-label","Vælg "+item.name+" til samlet justering");pick.onchange=()=>{if(pick.checked)multiSelection.add(item.id);else multiSelection.delete(item.id);drawLayerInspector()};
    row.append(pick,handle,button);layerList.append(row);
  }
  const selected=entries().filter(v=>multiSelection.has(v.id)&&v.visible&&!v.settings.locked&&!(v.settings.kind==="news"&&v.box.y+v.box.h>=99.9));
  if(selected.length){
    const batch=details("Samlet justering · "+selected.length+" elementer");batch.open=true;
    const run=(action)=>{const boxes=selected.map(v=>({...v.box}));if(!action(boxes)){widgetStatus.textContent="Elementerne kan ikke være inden for layoutet";return}snapshot();selected.forEach((v,i)=>{Object.assign(v.box,boxes[i]);if(v.index===undefined)custom.checked=true});displayedCameraBoxes=null;redraw();drawLayerInspector();queuePreview()};
    for(const [label,axis,mode] of [["Venstre","x",0],["Vandret center","x",.5],["Højre","x",1],["Top","y",0],["Lodret center","y",.5],["Bund","y",1]]){
      const btn=command(label,()=>run(boxes=>{const size=axis==="x"?"w":"h",anchor=boxes[0][axis]+boxes[0][size]*mode;for(const b of boxes)b[axis]=anchor-b[size]*mode;return boxes.every(b=>b[axis]>=0&&b[axis]+b[size]<=100)}));btn.disabled=selected.length<2;batch.append(btn)
    }
    for(const [label,size,axis] of [["Samme bredde","w","x"],["Samme højde","h","y"]]){
      const btn=command(label,()=>run(boxes=>{const value=boxes[0][size];if(selected.some(v=>v.index===undefined&&value<10))return false;for(const b of boxes){b[size]=value;b[axis]=Math.min(b[axis],100-value)}return true}));btn.disabled=selected.length<2;batch.append(btn)
    }
    for(const [label,axis,size] of [["Fordel vandret","x","w"],["Fordel lodret","y","h"]]){
      const btn=command(label,()=>run(boxes=>{const order=[...boxes].sort((a,b)=>a[axis]-b[axis]);const start=order[0][axis],end=Math.max(...order.map(b=>b[axis]+b[size])),gap=(end-start-order.reduce((sum,b)=>sum+b[size],0))/(order.length-1);if(gap<0)return false;let cursor=start;for(const b of order){b[axis]=cursor;cursor+=b[size]+gap}return true}));btn.disabled=selected.length<3;batch.append(btn)
    }
    batch.append(command("Ryd multivalg",()=>{multiSelection.clear();drawLayerInspector()}));widgetList.append(batch);
  }
  if(!active){widgetList.append(document.createTextNode("Vælg et element på skærmen eller i lagene."));return}
  const status=document.createElement("strong");status.className="studio-selected-name";status.textContent=active.name;widgetList.append(status);
  const index=sorted.findIndex(item=>item.id===active.id);
  const advancedElement=details("Avanceret · lås, position og design");
  for(const [label,to] of [["Helt frem",sorted.length-1],["Ét lag frem",index+1],["Ét lag tilbage",index-1],["Helt tilbage",0]]){
    const btn=command(label,()=>reorder(active.id,to));
    btn.disabled=to<0||to>=sorted.length||to===index;
    advancedElement.append(btn);
  }
  const item=active.settings;
  const redrawInspector=()=>{
    const opened=[...widgetList.querySelectorAll("details[open]")].map(el=>el.querySelector("summary").textContent);
    drawWidgets();
    for(const el of widgetList.querySelectorAll("details"))el.open=opened.includes(el.querySelector("summary").textContent);
    queuePreview();
  };
  const change=(key,value)=>{
    snapshot();
    if(active.index===undefined){
      mainElements[active.id]??=item;
      if(key==="hidden")layerInputs[active.id].visible.checked=!value;
    }
    item[key]=value;
    const name=layout.querySelector('[data-element="'+active.id+'"] .layout-element-name');
    if(key==="title"&&name)name.textContent=value||active.name;
    queuePreview();
  };
  const title=document.createElement("input");
  title.placeholder=active.name;title.setAttribute("aria-label","Visningsnavn");
  title.value=item.title||"";title.maxLength=160;title.onchange=()=>{change("title",title.value);redrawInspector()};
  widgetList.append(title);
  for(const [key,label,checked] of [
    ["hidden","Skjul element",!active.visible],["locked","Lås placering og størrelse",!!item.locked],
    ["fullscreen","Tillad fuld skærm",item.fullscreen??(active.index===undefined)],["fade","Kort fade ved visning",!!item.fade]
  ]){
    const l=document.createElement("label"),input=document.createElement("input");
    input.type="checkbox";input.checked=checked;
    input.onchange=()=>{change(key,input.checked);redrawInspector()};
    l.append(input,document.createTextNode(" "+label));
    (["locked","fade"].includes(key)?advancedElement:widgetList).append(l);
  }
  const geometry=details("Position og størrelse");
  const bottomTicker=item.kind==="news"&&item.y+item.h>=99.9;
  if(active.index===undefined){
    const help=document.createElement("small");
    help.textContent="Stablede kameraer deler pladsen over nyhedsbjælken automatisk.";
    geometry.append(help);
  }
  for(const [key,label,min] of [["x","X",0],["y","Y",0],["w","Bredde",active.index===undefined?10:3],["h","Højde",active.index===undefined?10:3]]){
    const l=document.createElement("label"),field=document.createElement("input");
    l.textContent=label+" (%)";field.type="number";field.min=min;field.max=100;field.step="0.1";
    field.dataset.geometry=key;
    field.value=String(Math.round(active.box[key]*100)/100);field.disabled=!!item.locked&&!(bottomTicker&&key==="h");
    field.onchange=()=>{
      if(!Number.isFinite(field.valueAsNumber)){syncPosition(active);return}
      snapshot();
      active.box[key]=Math.max(min,Math.min(100,Number(field.value)||0));
      active.box.x=Math.min(active.box.x,100-active.box.w);
      active.box.y=bottomTicker&&key==="h"?100-active.box.h:Math.min(active.box.y,100-active.box.h);
      if(active.index===undefined)custom.checked=true;
      displayedCameraBoxes=null;syncPosition(active);redraw();queuePreview();
    };
    l.append(field);geometry.append(l);
  }
  if(active.index!==undefined){
    const label=document.createElement("label"),scale=document.createElement("input"),note=document.createElement("small");
    label.textContent="Skalér ramme og indhold (%)";
    scale.type="number";scale.min="25";scale.max="300";scale.step="any";scale.value=item.design?.contentScale??100;
    note.textContent="Bredde, højde og indhold skaleres med samme faktor. Skaleringen stopper ved layoutets kant.";
    scale.onchange=()=>{
      if(scale.value===""||!scale.reportValidity()){scale.value=item.design?.contentScale??100;return}
      const {scale:applied,...size}=scaleWidget(active.box,Number(scale.value),bottomTicker);
      change("design",{...item.design,contentScale:applied});
      Object.assign(active.box,size);
      redrawInspector();
    };
    label.append(scale);geometry.append(label,note);
  }
  advancedElement.append(geometry);
  const designTools=details("Kopiér og nulstil design");
  const copyStatus=document.createElement("small");
  const paste=command("Indsæt design",()=>{
    if(!copiedDesign||copiedDesign.kind!==(item.kind||"camera"))return;
    change("design",cloneConfig(copiedDesign.value));redrawInspector();
  });
  paste.disabled=!copiedDesign||copiedDesign.kind!==(item.kind||"camera");
  designTools.append(command("Kopiér design",()=>{
    copiedDesign={kind:item.kind||"camera",value:cloneConfig(item.design||{})};
    paste.disabled=false;copyStatus.textContent="Design kopieret";
  }),paste,command("Nulstil design",()=>{change("design",{});redrawInspector()}),copyStatus);
  advancedElement.append(designTools);
  const alignment=details("Justér element til layout");
  for(const [label,axis,position] of [["Venstre","x",0],["Vandret center","x",.5],["Højre","x",1],["Top","y",0],["Lodret center","y",.5],["Bund","y",1]]){
    const btn=command(label,()=>{
      if(item.locked||bottomTicker)return;
      snapshot();active.box[axis]=(100-active.box[axis==="x"?"w":"h"])*position;
      if(active.index===undefined)custom.checked=true;
      redraw();redrawInspector();queuePreview();
    });
    btn.disabled=!!item.locked||bottomTicker;alignment.append(btn);
  }
  advancedElement.append(alignment);
  const design=designEditor(item,change,this._hass),timing=elementScheduleEditor(item,change,redrawInspector);
  design.open=false;timing.open=false;
  if(active.index===undefined){
    const entity=inputs["camera"+active.id.slice(1)]?.value;
    const duplicate=command("Duplikér som widget",()=>{
      if(widgets.length>=22)return;
      snapshot();
      const copy={...cloneConfig(item),...active.box,z:Math.min(29,active.z+1),
        title:(active.name+" (kopi)").slice(0,160)};
      Object.assign(copy,{kind:"lovelace",card:{type:"picture-entity",entity,camera_view:"live"}});
      widgets.push(copy);selection="w"+(widgets.length-1);drawWidgets();queuePreview();
    });
    duplicate.disabled=!entity;
    widgetList.append(duplicate,command("Fjern kamera fra layout",()=>{
      snapshot();mainElements[active.id]={...item,removed:true};selection=entries()[0]?.id;drawWidgets();queuePreview();
    }));
    advancedElement.append(design,timing);widgetList.append(advancedElement);
    return;
  }
  widgetList.append(command("Duplikér",()=>{
    if(widgets.length>=22){widgetStatus.textContent="Højst 22 elementer.";return}
    snapshot();
    const copy=cloneConfig(item);
    copy.title=(active.name+" (kopi)").slice(0,160);copy.x=Math.min(100-copy.w,copy.x+3);copy.y=Math.min(100-copy.h,copy.y+3);
    copy.z=Math.min(29,copy.z+1);
    widgets.push(copy);selection="w"+(widgets.length-1);drawWidgets();queuePreview();
  }),command("Fjern element",()=>{
    snapshot();multiSelection.clear();widgets.splice(active.index,1);selection=entries()[0]?.id;drawWidgets();queuePreview();
  }));
  const fields=details("Indhold");
  const type=document.createElement("select");type.setAttribute("aria-label","Elementtype");
  appendOptions(type,widgetKinds,item.kind||"state");
  type.onchange=()=>{
    change("kind",type.value);
    redrawInspector();
  };
  fields.open=true;fields.append(type);
  fields.append(widgetInputs(this._hass,item,change,sources));
  if(!["lovelace","news","clock","calendar","text","image",...WALL_KINDS].includes(item.kind)){
    const input=document.createElement("input");input.placeholder="Ikon, fx mdi:thermometer";input.value=item.icon||"";
    input.onchange=()=>change("icon",/^mdi:[a-z0-9-]+$/.test(input.value)?input.value:"");
    fields.append(input);
  }
  if(item.kind==="history"){
    const hours=document.createElement("select");
    appendOptions(hours,[1,6,12,24,48,168].map(value=>[String(value),value+" timer"]),String(item.hours||24));
    hours.onchange=()=>change("hours",Number(hours.value));fields.append(hours);
  }
  if(item.kind==="gauge")for(const [key,name,defaultValue] of [["min","Måler minimum",0],["max","Måler maksimum",100]]){
    const label=document.createElement("label"),field=document.createElement("input");
    label.textContent=name;field.type="number";field.value=item[key]??defaultValue;
    field.onchange=()=>change(key,Number(field.value));label.append(field);fields.append(label);
  }
  advancedElement.append(design,timing);widgetList.append(fields,advancedElement);
};
const drawWidgets=()=>{
  layout.querySelectorAll(".layout-element").forEach(el=>el.remove());
  const items=entries();
  if(!items.some(item=>item.id===selection))selection=items[0]?.id;
  for(const item of items)canvasItem(item);
  redraw();drawLayerInspector();
};
widgetStatus.setAttribute("role","status");
const addKind=document.createElement("select"),kindSearch=document.createElement("input");
addKind.setAttribute("aria-label","Ny elementtype");
kindSearch.type="search";kindSearch.placeholder="Find en elementtype";
const populateKinds=()=>{
  const previous=addKind.value;
  const groups=[
    ["Kort",["lovelace","news","calendar",...WALL_KINDS]],
    ["Indhold",["clock","text","image"]],
    ["Home Assistant",["state","toggle","button","brightness","temperature","history","gauge"]]
  ];
  addKind.replaceChildren();
  for(const [label,kinds] of groups){
    const group=document.createElement("optgroup");group.label=label;
    for(const [value,name] of widgetKinds){
      if(kinds.includes(value)&&name.toLowerCase().includes(kindSearch.value.toLowerCase()))group.append(new Option(name,value));
    }
    if(group.childElementCount)addKind.append(group);
  }
  if([...addKind.options].some(option=>option.value===previous))addKind.value=previous;
};
kindSearch.oninput=populateKinds;populateKinds();
const add=(kind,card,point)=>{
  if(!kind)return;
  if(widgets.length>=22){widgetStatus.textContent="Der kan tilføjes op til 22 elementer.";return}
  snapshot();
  const index=widgets.length,z=Math.min(29,Math.max(-1,...entries().map(item=>item.z))+1);
  const widget={kind,entity:"",x:5+(index%3)*29,y:5+(Math.floor(index/3)%3)*29,w:27,h:27,z};
  if(card)widget.card=card;
  if(point){
    widget.x=Math.max(0,Math.min(100-widget.w,point.x));
    widget.y=Math.max(0,Math.min(100-widget.h,point.y));
  }
  widgets.push(widget);selection="w"+index;drawWidgets();queuePreview();
};
const cardLibrary=details("Vælg og træk Home Assistant-kort");
const cardPoint=(x,y)=>{
  const bounds=layout.getBoundingClientRect();
  if(!bounds.width||!bounds.height||x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom)return null;
  return {x:(x-bounds.left)*100/bounds.width,y:(y-bounds.top)*100/bounds.height};
};
let draggedCard;
const fromLibrary=existingCards(this._hass,(card,point)=>add("lovelace",card,point),{
  begin:card=>{draggedCard=card;layout.dataset.cardDrop="true"},
  clear:()=>{draggedCard=null;delete layout.dataset.cardDrop},
  point:cardPoint
});
cardLibrary.append(fromLibrary);
cardLibrary.ontoggle=()=>{if(cardLibrary.open)fromLibrary.loadInitial()};
layout.ondragover=event=>{if(draggedCard){event.preventDefault();event.dataTransfer.dropEffect="copy"}};
layout.ondrop=event=>{
  if(!draggedCard)return;
  event.preventDefault();
  const point=cardPoint(event.clientX,event.clientY);
  if(point)add("lovelace",cloneConfig(draggedCard),point);
  draggedCard=null;delete layout.dataset.cardDrop;
};
widgetPanel.append(kindSearch,addKind,command("Tilføj element",()=>{
  add(addKind.value);inspector.scrollIntoView({block:"nearest"});
}),widgetStatus);
drawWidgets();
const profiles=cloneConfig(this.cfg.profiles||{});const profileName=document.createElement("input");profileName.placeholder="Layoutnavn";const profileSelect=document.createElement("select");const boardLabel=name=>liveboardTitle(this.baseConfig||{},name);const refreshProfiles=()=>{profileSelect.replaceChildren(new Option("Vælg gemt layout",""));for(const name of Object.keys(profiles).sort())profileSelect.add(new Option(boardLabel(name),name))};refreshProfiles();const profileStatus=document.createElement("small");const capture=(includeDrafts=false)=>{const v={elementSettings:cloneConfig(mainElements),widgets:cloneConfig(includeDrafts?widgets:widgets.filter(widgetConfigured)),news:input.value,sources:sources.filter((_,i)=>checks[i].checked),layout:custom.checked?cloneConfig(draft):null,visibility:Object.fromEntries(Object.entries(layerInputs).map(([id,v])=>[id,v.visible.checked])),layers:Object.fromEntries(Object.entries(layerInputs).map(([id,v])=>[id,Number(v.layer.value)||0]))};for(const k in inputs)v[k]=inputs[k].value;return v};const profileSave=document.createElement("button");profileSave.textContent="Gem layout";profileSave.onclick=()=>{const name=profileName.value.trim();if(!name||name.length>64||["__proto__","constructor","prototype"].includes(name)){profileStatus.textContent="Ugyldigt layoutnavn";return}snapshot();Object.defineProperty(profiles,name,{value:capture(),enumerable:true,writable:true,configurable:true});refreshProfiles();profileSelect.value=name;profileStatus.textContent="Layout klar – tryk Gem for permanent lagring"};const profileLoad=document.createElement("button");profileLoad.textContent="Indlæs layout";const applyProfile=(v,record=true,restoredDraft)=>{if(!v)return;if(record)snapshot();multiSelection.clear();v=withLayoutDefaults(v);
accessInput.value=v.accessUsers||"";screenFormat.value=v.screenFormat==="16:9"?"16:9":"auto";screenScale.value=String(v.screenScale||100);
if(v.themeLibrary&&Object.getPrototypeOf(v.themeLibrary)===Object.prototype)Object.assign(themeLibrary,v.themeLibrary);
for(const k in inputs){
  const value=v[k]??(k.startsWith("scale")?v[k.toLowerCase()]:({nightStart:"22:00",nightEnd:"07:00",nightBrightness:100})[k]);
  if(value==null)continue;
  const el=inputs[k];
  if(el.tagName==="SELECT"&&value&&!Array.from(el.options).some(o=>o.value===value))el.add(new Option(value,value));
  el.value=value;
}for(const option of calendarPicker.options)option.selected=calendarValue.value.split(",").includes(option.value);refreshWriteCalendar(v.calendarWrite||"");mainElements=cloneConfig(v.elementSettings||{});dockNews.value=v.dockNews||"no";
widgets.splice(0,widgets.length,...cloneConfig(Array.isArray(v.widgets)?v.widgets:[]));
input.value=v.news||"";checks.forEach((c,i)=>c.checked=(v.sources??sources.slice(0,4)).includes(sources[i]));
for(const [id,controls] of Object.entries(layerInputs)){
  controls.visible.checked=v.visibility?.[id]!==false;
  controls.layer.value=v.layers?.[id]??0;
}
custom.checked=!!v.layout;draft=cloneConfig(restoredDraft||v.layout||defaultDraft());
drawWidgets();if(record)profileStatus.textContent="Layout indlæst – tryk Gem for at aktivere"};profileLoad.onclick=()=>{if(profileSelect.value)applyProfile({...this.baseConfig,...profiles[profileSelect.value]})};const profileDelete=document.createElement("button");profileDelete.textContent="Fjern gemt layout";profileDelete.onclick=()=>{if(profileSelect.value){snapshot();delete profiles[profileSelect.value];refreshProfiles();profileStatus.textContent="Layout fjernet – tryk Gem"}};const formatProfile=document.createElement("select");formatProfile.setAttribute("aria-label","Profil til skærmformat");
for(const name of ["TV 16-9","Tablet liggende","Tablet stående","Telefon liggende","Telefon stående","APPC vægpanel"])formatProfile.add(new Option(name,name));
const createFormatProfile=command("Gem layout som skærmprofil",()=>{const name=formatProfile.value;if(hasOwn(profiles,name)){profileStatus.textContent="Profilen findes allerede. Indlæs den eller brug Gem layout for at overskrive.";return}profileName.value=name;profileSave.click()});
const openLiveboard=command("Åbn dette LiveBoard",()=>{
  const id=liveboardId(this.baseConfig||{},profileSelect.value);
  if(!id){profileStatus.textContent="Vælg et gemt layout. Gem nye profiler, og åbn Studio igen først.";return}
  const link=new URL("/tiny-liveboard",location.origin);
  link.searchParams.set("board",id);
  window.open(link.href,"_blank","noopener");
});
settings.append(profileName,profileSave,profileSelect,profileLoad,profileDelete,formatProfile,createFormatProfile,profileStatus);const screenAssignments=document.createElement("textarea");screenAssignments.placeholder='{"kitchen":"Køkken"}';screenAssignments.value=JSON.stringify(this.cfg.screens||{},null,2);const profileAccess=document.createElement("label");
profileAccess.textContent="Tilladte HA-bruger-ID’er (kommasepareret, tomt felt giver alle adgang)";
const accessInput=document.createElement("input");
accessInput.value=this.cfg.accessUsers||"";
inputs.accessUsers=accessInput;
profileAccess.append(accessInput);
e.append(profileAccess);
const screenLabel=document.createElement("label");screenLabel.textContent="Skærm-ID → gemt layout (URL ?screen=kitchen)";screenLabel.append(screenAssignments);settings.append(screenLabel);const screenEditor=document.createElement("fieldset");screenEditor.innerHTML="<legend>Visuel skærmtilknytning</legend>";const screenHelp=document.createElement("small");screenHelp.textContent="Tilknyt en gemt profil til et unikt skærm-ID med ?screen=ID. Brug ?auto_profile=1 for automatisk valg blandt skærmformatprofiler, når ingen manuel profil er valgt.";screenEditor.append(screenHelp);const screenRows=document.createElement("div"),newScreen=document.createElement("input"),newProfile=document.createElement("select"),addScreen=document.createElement("button"),screenError=document.createElement("small");newScreen.placeholder="Skærm-ID";addScreen.textContent="Tilføj skærm";addScreen.type="button";screenEditor.append(screenRows,newScreen,newProfile,addScreen,screenError);settings.append(screenEditor);const readScreens=()=>{const value=JSON.parse(screenAssignments.value||"{}");if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Ugyldig skærmoversigt");return value};const paintScreens=()=>{screenRows.replaceChildren();newProfile.replaceChildren(new Option("Vælg et gemt layout",""));for(const name of Object.keys(profiles).sort())newProfile.add(new Option(boardLabel(name),name));try{for(const [id,name] of Object.entries(readScreens())){const row=document.createElement("div"),label=document.createElement("span"),remove=document.createElement("button"),link=document.createElement("a");label.textContent=id+" → "+(boardLabel(name)||"Standardprofil");link.href=location.origin+"/tiny-liveboard?screen="+encodeURIComponent(id);link.target="_blank";link.rel="noopener";link.textContent="Åbn";remove.type="button";remove.textContent="Fjern";remove.onclick=()=>{const value=readScreens();snapshot();delete value[id];screenAssignments.value=JSON.stringify(value,null,2);drawSchedules()};row.append(label,link,remove);screenRows.append(row)}screenError.textContent=""}catch(e){screenError.textContent=e.message}};addScreen.onclick=()=>{try{const id=newScreen.value.trim();if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id)||["__proto__","constructor","prototype"].includes(id))throw Error("Brug 1–64 bogstaver, tal, bindestreger eller underscore");if(!newProfile.value)throw Error("Vælg et gemt layout til skærmen");const value=readScreens();snapshot();value[id]=newProfile.value;screenAssignments.value=JSON.stringify(value,null,2);newScreen.value="";drawSchedules()}catch(e){screenError.textContent=e.message}};screenAssignments.addEventListener("input",paintScreens);
const systemReport=document.createElement("div"),systemCheck=command("Kontrollér systemstatus",async()=>{systemCheck.disabled=true;try{const data=await this._hass.callWS({type:"tiny_liveboard/system_status"});systemReport.replaceChildren();for(const [label,value] of [["Frontend",frontendVersion],["Layoutschema",data.schema],["Revision",data.revision],["Profiler",data.profiles],["Skærme",data.screens],["Elementer",data.widgets],["Aktive afspilningstilladelser",data.playback_grants],["Drift",data.closing?"Lukker":"Aktiv"]]){const row=document.createElement("p");row.textContent=label+" · "+value;systemReport.append(row)}}catch{systemReport.textContent="Systemstatus utilgængelig. Kontrollér backendversion."}finally{systemCheck.disabled=false}});
const monitor=document.createElement("div"),monitorButton=document.createElement("button");monitorButton.textContent="Opdatér skærmstatus";monitorButton.onclick=async()=>{monitorButton.disabled=true;try{const rows=await this._hass.callWS({type:"tiny_liveboard/screen_status"});monitor.replaceChildren();for(const row of rows){const line=document.createElement("p");line.textContent=row.screen+" · "+(row.online?"Online":"Offline")+" · "+(boardLabel(row.profile||row.assigned_profile)||"Standardprofil")+(row.visible===false?" · skjult":"")+(row.age==null?" · aldrig set":" · "+Math.round(row.age)+" sek. siden");monitor.append(line)}if(!rows.length)monitor.textContent="Ingen registrerede skærme"}catch{monitor.textContent="Status utilgængelig"}finally{monitorButton.disabled=false}};settings.append(monitorButton,monitor);monitorButton.click();const schedules=document.createElement("textarea");schedules.value=JSON.stringify(this.cfg.schedules||[],null,2);schedules.placeholder='[{"screen":"kitchen","profile":"Aften","days":[0,1,2,3,4,5,6],"start":"18:00","end":"23:00"}]';const scheduleLabel=document.createElement("label");scheduleLabel.textContent="Profilplan (JSON, 0=søndag, 6=lørdag; første match vinder)";scheduleLabel.append(schedules);settings.append(scheduleLabel);
let originalScreens=screenAssignments.value,originalRules=schedules.value;
const planChanged=()=>originalScreens!==screenAssignments.value||originalRules!==schedules.value;
const timeSwitch=timeSwitchEditor({readScreens,profiles,base:()=>this.baseConfig,title:boardLabel,
  schedules,snapshot,timeZone:()=>this._hass?.config?.time_zone});
const drawSchedules=()=>{paintScreens();scheduleLabel.hidden=timeSwitch.draw()};
screenAssignments.addEventListener("change",drawSchedules);
schedules.addEventListener("change",drawSchedules);
drawSchedules();
const kiosk=document.createElement("select");kiosk.add(new Option("Vis værktøjer",""));kiosk.add(new Option("Skjul værktøjer","yes"));kiosk.value=this.cfg.kiosk||"";inputs.kiosk=kiosk;const kl=document.createElement("label");kl.textContent="Kioskvisning ";kl.append(kiosk);settings.append(kl);
const nightFields=[];
for(const [key,title,initial] of [["nightStart","Dæmp fra","22:00"],["nightEnd","Dæmp indtil","07:00"],["nightBrightness","Natlysstyrke i % (100 slår fra)",100]]){
  const field=document.createElement("input"),label=document.createElement("label");
  field.type=key==="nightBrightness"?"number":"time";
  if(field.type==="number"){field.min=20;field.max=100}
  field.value=this.cfg[key]||initial;
  field.required=true;
  field.onchange=()=>{
    if(!field.checkValidity())field.value=initial;
    queuePreview();
  };
  inputs[key]=field;label.textContent=title+" ";label.append(field);nightFields.push(label);
}
const backup=document.createElement("fieldset");backup.innerHTML="<legend>Backup og gendannelse</legend>";const exportAll=document.createElement("button");exportAll.textContent="Eksportér konfiguration";exportAll.onclick=()=>{try{const data={format:"tiny-liveboard",version:1,config:{...capture(),themeLibrary,profiles:cloneConfig(profiles),screens:JSON.parse(screenAssignments.value),schedules:JSON.parse(schedules.value)}};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="tiny-liveboard-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{profileStatus.textContent="Ret ugyldige skærmtildelinger eller tidsplaner før eksport"}};const file=document.createElement("input");file.type="file";file.accept=".json,application/json";const importAll=document.createElement("button");importAll.textContent="Indlæs backup";importAll.onclick=async()=>{try{const selected=file.files[0];if(!selected||selected.size>1048576)throw Error("file");const data=JSON.parse(await selected.text());if(data.format!=="tiny-liveboard"||data.version!==1)throw Error("version");const valid=v=>{if(!v||typeof v!=="object"||Array.isArray(v)||(v.widgets!=null&&(!Array.isArray(v.widgets)||v.widgets.length>22))||(v.sources!=null&&!Array.isArray(v.sources)))return false;const box=(b,min=10)=>b&&["x","y","w","h"].every(k=>Number.isFinite(b[k]))&&b.x>=0&&b.y>=0&&b.w>=min&&b.h>=min&&b.x+b.w<=100.000001&&b.y+b.h<=100.000001;return (!v.layout||Object.keys(defaults).every(id=>box(v.layout[id])))&&(v.widgets||[]).every(w=>box(w,3)&&Number.isInteger(w.z)&&w.z>=0&&w.z<=29&&widgetConfigured(w))&&["auto","16:9"].includes(v.screenFormat??"auto")&&Number(v.screenScale??100)>=90&&Number(v.screenScale??100)<=150&&Object.keys(inputs).every(k=>v[k]==null||["string","number","boolean"].includes(typeof v[k]))};const v=await this._hass.callWS({type:"tiny_liveboard/import_config",config:data.config});if(!valid(v)||!v.profiles||typeof v.profiles!=="object"||Array.isArray(v.profiles)||Object.keys(v.profiles).length>100||Object.entries(v.profiles).some(([k,p])=>!k||k.length>64||["__proto__","constructor","prototype"].includes(k)||!valid(p)))throw Error("config");const importedScreens=v.screens??{},importedRules=v.schedules??[];if(!importedScreens||typeof importedScreens!=="object"||Array.isArray(importedScreens)||Object.keys(importedScreens).length>100||Object.entries(importedScreens).some(([id,name])=>! /^[a-zA-Z0-9_-]{1,64}$/.test(id)||typeof name!=="string"||!hasOwn(v.profiles,name))||!Array.isArray(importedRules)||importedRules.length>100||importedRules.some(rule=>!rule||!hasOwn(importedScreens,rule.screen)||!hasOwn(v.profiles,rule.profile)||!Array.isArray(rule.days)||!rule.days.length||rule.days.some(d=>!Number.isInteger(d)||d<0||d>6)||![rule.start,rule.end].every(t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||rule.start===rule.end))throw Error("screens");if(!window.confirm("Erstat Studio-konfigurationen med denne backup? Ændringer aktiveres først ved Gem."))return;applyProfile(v);for(const k of Object.keys(profiles))delete profiles[k];for(const [k,p] of Object.entries(v.profiles))Object.defineProperty(profiles,k,{value:p,enumerable:true,writable:true,configurable:true});refreshProfiles();screenAssignments.value=JSON.stringify(importedScreens,null,2);schedules.value=JSON.stringify(importedRules,null,2);drawSchedules();profileStatus.textContent="Backup indlæst – kontrollér entiteter og tryk Gem for at aktivere"}catch{profileStatus.textContent="Backup afvist: ugyldigt format, version eller indhold"}};const backupWarning=document.createElement("p");backupWarning.textContent="En fuld backup kan indeholde private adresser, kamerastreams og brugerindstillinger. Opbevar filen sikkert. Import aktiveres først ved Gem.";
const exportProfile=command("Eksportér valgt profil",()=>{const name=profileSelect.value;if(!hasOwn(profiles,name)){profileStatus.textContent="Vælg et gemt layout";return}const url=URL.createObjectURL(new Blob([JSON.stringify({format:"tiny-liveboard-profile",version:1,name,profile:profiles[name]},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="tiny-liveboard-profile.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
const profileFile=document.createElement("input");profileFile.type="file";profileFile.accept=".json,application/json";
const importProfile=command("Importér profil",async()=>{try{const selected=profileFile.files[0];if(!selected||selected.size>524288)throw Error();const data=JSON.parse(await selected.text());const name=String(data.name||"").trim();if(data.format!=="tiny-liveboard-profile"||data.version!==1||!name||name.length>64||["__proto__","constructor","prototype"].includes(name)||hasOwn(profiles,name)||!data.profile||typeof data.profile!=="object"||Array.isArray(data.profile))throw Error();const result=await this._hass.callWS({type:"tiny_liveboard/import_config",config:{...capture(),profiles:{[name]:data.profile},screens:{},schedules:[]}});if(!hasOwn(result.profiles||{},name))throw Error();snapshot();Object.defineProperty(profiles,name,{value:result.profiles[name],enumerable:true,writable:true,configurable:true});refreshProfiles();profileSelect.value=name;profileStatus.textContent="Profil importeret – tryk Gem for at aktivere"}catch{profileStatus.textContent="Profil afvist: ugyldig fil eller eksisterende profilnavn"}});
backup.append(backupWarning,exportAll,file,importAll,exportProfile,profileFile,importProfile);
const save=document.createElement("button");save.textContent="Gem";
const saveLayout=async(shared=false)=>{
if([...widgetList.querySelectorAll("textarea")].some(t=>!t.reportValidity()))return;
if(widgets.some(widget=>!widgetConfigured(widget))){
  const message="Vælg entitet eller anvend kortkode for alle tilføjede elementer.";
  widgetStatus.textContent=message;
  selection="w"+widgets.findIndex(widget=>!widgetConfigured(widget));
  drawWidgets();openTab("Layout");workspace.show("controls");inspector.scrollIntoView({block:"nearest"});
  profileStatus.textContent=message;
  return;
}
if(remoteEdit){
  if(!remoteEdit.token||save.disabled)return;
  save.disabled=true;
  try{await remoteEdit.save(capture())}
  catch(error){remoteMessage.textContent=error?.message||"Layoutet kunne ikke gemmes."}
  finally{save.disabled=false}
  return;
}
if(!shared&&pickedTarget()&&pickedTarget().device!==local?.device){
  profileStatus.textContent="Vælg Start live for at redigere og gemme på målskærmen.";
  return;
}
if(local&&!shared){
  save.disabled=true;
  try{
    const {device,profile,revision,base_revision}=local;
    local=await this._hass.callWS({type:"tiny_liveboard/local_save",device,profile,revision,base_revision,
      layout:Object.fromEntries(Object.entries(capture()).filter(([key])=>local.keys.includes(key)))});
    local.device=device;
    cleanSignature=JSON.stringify(capture());
    profileStatus.textContent="Layout gemt på "+(local.name||"denne skærm")+".";
    this.debug("layout_save","device_confirmed");
    queuePreview();
  }catch(error){
    this.debug("layout_save",errorKind(error));
    profileStatus.textContent=error?.code==="conflict"?error.message:"Kunne ikke gemme på skærmen. Dine ændringer er bevaret i Studio.";
  }finally{save.disabled=false}
  return;
}
const cfg={...this.cfg,news:input.value,sources:sources.filter((_,i)=>checks[i].checked)};for(const k in inputs)cfg[k]=inputs[k].value;cfg.layout=custom.checked?draft:null;cfg.elementSettings=cloneConfig(mainElements);delete cfg._activeProfile;cfg.profiles=profiles;cfg.themeLibrary=themeLibrary;
try{
  const {screens,schedules:rules}=scheduleUpdate(cfg,screenAssignments.value,schedules.value).config;
  cfg.screens=screens;cfg.schedules=rules;
}catch{profileStatus.textContent="Ugyldig skærmtilknytning eller profilplan";return}
cfg.widgets=widgets.filter(widgetConfigured).map(v=>({...v,w:Math.min(v.w,100-v.x),h:Math.min(v.h,100-v.y)}));cfg.visibility=Object.fromEntries(Object.entries(layerInputs).map(([id,v])=>[id,v.visible.checked]));cfg.layers=Object.fromEntries(Object.entries(layerInputs).map(([id,v])=>[id,Number(v.layer.value)||0]));save.disabled=true;try{const latest=await this._hass.callWS({type:"tiny_liveboard/get"});if(JSON.stringify(latest)!==JSON.stringify(this.baseConfig)){profileStatus.textContent="Konfigurationen er ændret på en anden skærm. Luk og genåbn Studio før du gemmer.";save.disabled=false;return}const saved=await this._hass.callWS({type:"tiny_liveboard/save",config:cfg,expected_revision:this.cfg._revision??0});Object.assign(cfg,saved);delete cfg._activeProfile;this.debug("layout_save","confirmed")}catch(err){this.debug("layout_save",errorKind(err));profileStatus.textContent=err?.code==="conflict"?"Konfigurationen er ændret på en anden skærm – eksportér eventuelt dine ændringer før genåbning":"Kunne ikke gemme – dine ændringer er bevaret i Studio";save.disabled=false;return}e.dispose();e.remove();this.applyConfig(this.setBaseConfig(cfg))};
save.onclick=()=>saveLayout();
const saveShared=command("Gem som fælles standard",()=>saveLayout(true));
const savePlan=command("Gem tidsplan",async()=>{
  if(remoteEdit||save.disabled||!planChanged())return;
  const screenText=screenAssignments.value,ruleText=schedules.value;
  let request;
  try{request=scheduleUpdate(this.baseConfig,screenText,ruleText)}
  catch(error){
    profileStatus.textContent=error.message==="profile"?
      "Vælg et allerede gemt layout, eller gem det nye layout med fælles standard først.":
      "Kontrollér skærm, dage og tidspunkter. Udkastet er bevaret.";
    return;
  }
  savePlan.disabled=save.disabled=saveShared.disabled=remoteButton.disabled=true;
  try{
    const config=await this._hass.callWS(request);
    if(!e.isConnected)return;
    this.baseConfig=config;
    this.cfg={...this.cfg,_revision:config._revision,screens:config.screens,schedules:config.schedules};
    if(local?.base_revision===request.expected_revision)local.base_revision=config._revision;
    originalScreens=screenText;originalRules=ruleText;
    profileStatus.textContent="Skærmtilknytninger og ugeplaner gemt. Layoutet er uændret.";
  }catch(error){
    profileStatus.textContent=error?.code==="conflict"?"En anden har gemt. Genåbn Studio før du gemmer igen.":
      "Kunne ikke gemme skærmplanen. Udkastet er bevaret.";
  }finally{
    save.disabled=saveShared.disabled=false;
    if(e.isConnected){updateSelection();queuePreview()}
  }
});
e.append(save);const close=document.createElement("button");close.textContent="Luk";close.onclick=()=>{e.dispose();e.remove();this.boardSwitch?.refresh()};e.append(close);
const live=document.createElement("tiny-liveboard-board-081");
live.previewMode=true;
live.toggleAttribute("inert",true);
// WebView 96 lacks inert. Keep focus and activation with layout controls there.
live.addEventListener("focusin",()=>{if(!live.previewInteractive)testCards.focus({preventScroll:true})});
live.addEventListener("click",event=>{
  if(!live.previewInteractive){event.preventDefault();event.stopImmediatePropagation()}
},true);
live.mode="normal";
live.previewRatios=this.cameras?.map(camera=>camera.ratio);

live._hass=this._hass;
live.attachShadow({mode:"open"});
const testCards=document.createElement("button");
testCards.textContent="Afprøv kort";
testCards.setAttribute("aria-pressed","false");
testCards.onclick=()=>{
  const active=layout.dataset.interactive!=="true";
  layout.dataset.interactive=String(active);
  placement.bar.hidden=placement.coordinates.hidden=active||!entries().length;
  testCards.setAttribute("aria-pressed",String(active));
  testCards.textContent=active?"Redigér placering":"Afprøv kort";
  live.previewInteractive=active;
  live.toggleAttribute("inert",!active);
  live.style.pointerEvents=active?"auto":"none";
  const board=live.shadowRoot.querySelector(".board");
  if(board)board.setAttribute("aria-hidden",String(!active));
};
layout.classList.add("studio-canvas-surface");
const previewHost=document.createElement("div");
previewHost.className="studio-preview-window";
previewHost.append(live);
live.style.cssText="position:absolute;inset:0 auto auto 0;display:block;transform-origin:top left;pointer-events:none";
const previewControls=document.createElement("div"), targetLabel=document.createElement("label");
previewControls.className="studio-preview-controls";
targetLabel.setAttribute("aria-label","Målskærm");
const target=document.createElement("select"), dimensions=document.createElement("output"), updateTargets=document.createElement("button");
target.add(new Option("Denne skærm",""));target.setAttribute("aria-label","Målskærm");
targetLabel.append(target);
updateTargets.type="button";updateTargets.textContent="↻";updateTargets.title="Hent skærme";updateTargets.setAttribute("aria-label","Hent skærme");
dimensions.setAttribute("aria-live","polite");
const remoteButton=document.createElement("button"), cancelButton=document.createElement("button");
remoteButton.type=cancelButton.type="button";remoteButton.textContent="Start live";remoteButton.setAttribute("aria-label","Start live-redigering");cancelButton.textContent="Annullér";cancelButton.setAttribute("aria-label","Annullér live");
cancelButton.hidden=true;
const remoteMessage=document.createElement("output");
remoteMessage.setAttribute("role","status");
const captionLabel=document.createElement("label"),remoteCaption=document.createElement("input");
captionLabel.textContent="Nyhedstekst ";captionLabel.hidden=true;
captionLabel.append(remoteCaption);
remoteCaption.oninput=()=>{input.value=remoteCaption.value;queuePreview()};
const naming=document.createElement("div"),nameLabel=document.createElement("label"),deviceName=document.createElement("input");
nameLabel.textContent="Skærmnavn "; deviceName.maxLength=64; nameLabel.append(deviceName);
const primaryLabel=document.createElement("label"),primary=document.createElement("input");
primary.type="checkbox";primaryLabel.append(primary,document.createTextNode(" Primær skærm"));
const nameSave=document.createElement("button");
nameSave.type="button";nameSave.textContent="Gem skærmnavn";
const targetInfo=document.createElement("small");
const openTargetLog=document.createElement("button"), targetLogStatus=document.createElement("output"), targetLogHelp=document.createElement("p");
targetLogHelp.textContent="Vælg en online skærm under Målskærm. Knappen åbner testloggen på den skærm.";
openTargetLog.type="button";
openTargetLog.textContent="Åbn testlog på målskærmen";
openTargetLog.disabled=true;
targetLogStatus.setAttribute("role","status");
let openingTargetLog=false;
openTargetLog.onclick=async()=>{
  const row=pickedTarget();
  if(!row?.online||openingTargetLog)return;
  openingTargetLog=true;
  openTargetLog.disabled=true;
  targetLogStatus.textContent="Venter på at målskærmen åbner testloggen…";
  try{
    await this._hass.callWS({type:"tiny_liveboard/remote_open_debug",device:row.device});
    if(pickedTarget()?.device===row.device)targetLogStatus.textContent="Målskærmen har åbnet testloggen. Logning er startet.";
  }catch(error){
    if(pickedTarget()?.device===row.device)targetLogStatus.textContent=error?.message||"Målskærmen svarede ikke. Kontrollér forbindelsen.";
  }finally{
    openingTargetLog=false;
    openTargetLog.disabled=!pickedTarget()?.online;
  }
};
const deviceBoardLabel=document.createElement("label"),deviceBoard=document.createElement("select");
deviceBoardLabel.textContent="LiveBoard til målskærmen ";
deviceBoardLabel.append(deviceBoard);
const deviceBoardSave=document.createElement("button"),deviceBoardStatus=document.createElement("output");
deviceBoardSave.type="button";deviceBoardSave.textContent="Gem skærmens LiveBoard";
deviceBoardStatus.setAttribute("role","status");
let savingDeviceBoard=false;
deviceBoardSave.onclick=async()=>{
  const row=pickedTarget();
  if(!row||remoteEdit||savingDeviceBoard)return;
  savingDeviceBoard=true;deviceBoardSave.disabled=true;
  try{
    const config=await this._hass.callWS({type:"tiny_liveboard/set_device_liveboard",
      device:row.device,board:deviceBoard.value,expected_revision:this.baseConfig._revision??0});
    this.baseConfig=config;
    this.cfg={...this.cfg,_revision:config._revision,_liveboard_assignments:config._liveboard_assignments};
    if(target.value===row.device)deviceBoardStatus.textContent="Gemt. Skærmen opdaterer selv, når den er online.";
  }catch(error){
    if(target.value===row.device)deviceBoardStatus.textContent=error?.message||"Skærmvalget kunne ikke gemmes.";
  }finally{savingDeviceBoard=false;deviceBoardSave.disabled=!!remoteEdit||!pickedTarget()}
};
const rotationEditor=rotationStudio({
  blocked:()=>!!remoteEdit||save.disabled||savingDeviceBoard,
  save:async(device,plan,revision)=>{
    if(remoteEdit||save.disabled||savingDeviceBoard||pickedTarget()?.device!==device)throw Error("Skærmen er ikke klar.");
    save.disabled=saveShared.disabled=remoteButton.disabled=target.disabled=true;
    try{
      const config=await this._hass.callWS({type:"tiny_liveboard/set_device_rotation",device,plan,expected_revision:revision});
      this.baseConfig=config;
      this.cfg={...this.cfg,_revision:config._revision,rotations:config.rotations};
      if(local?.base_revision===revision)local.base_revision=config._revision;
      return config;
    }finally{save.disabled=saveShared.disabled=false;if(e.isConnected){updateSelection();queuePreview()}}
  }
});
const eventEditor=eventStudio({
  blocked:()=>!!remoteEdit||save.disabled||savingDeviceBoard,
  save:async request=>{
    if(remoteEdit||save.disabled||savingDeviceBoard||pickedTarget()?.device!==request.device)
      throw Error("Skærmen er ikke klar.");
    save.disabled=saveShared.disabled=remoteButton.disabled=target.disabled=true;
    try{
      const result=await this._hass.callWS(request);
      if(!Number.isSafeInteger(result?._revision)||!Array.isArray(result.event_rules?.[request.device]))
        throw Error("Gemning kunne ikke bekræftes. Genåbn Studio.");
      const event_rules={...this.baseConfig.event_rules,...result.event_rules};
      this.baseConfig={...this.baseConfig,event_rules,_revision:result._revision};
      this.cfg={...this.cfg,event_rules,_revision:result._revision};
      if(local?.base_revision===request.expected_revision)local.base_revision=result._revision;
      return result;
    }finally{save.disabled=saveShared.disabled=false;if(e.isConnected){updateSelection();queuePreview()}}
  }
});
naming.hidden=true;naming.append(nameLabel,primaryLabel,nameSave,deviceBoardLabel,deviceBoardSave,deviceBoardStatus,rotationEditor.element,eventEditor.element);

const simulatedSize=document.createElement("select");simulatedSize.setAttribute("aria-label","Simuler skærmformat");
for(const [v,label] of [["","Faktisk skærm"],["1920x1080","16:9 · TV"],["1280x800","16:10 · Tablet"],["800x1280","10:16 · Tablet stående"],["390x844","Telefon stående"],["844x390","Telefon liggende"]])simulatedSize.add(new Option(label,v));
simulatedSize.onchange=()=>queuePreview();
previewControls.append(targetLabel,simulatedSize,updateTargets,remoteButton,cancelButton);
dimensions.className="studio-preview-dimensions";
const controlOverview=document.createElement("div");
controlOverview.dataset.full="true";
controlOverview.setAttribute("aria-live","polite");
controlOverview.textContent="Hent skærme for at se status.";
let overviewRows=null;
const screenSearch={query:""};
let shortcuts;
let targets=[],initialTargets=true,previewFrame=0,previewSignature="",sentSignature="",remoteEdit=null,remoteOriginal=null,templateGallery;
const studioUser=this._hass.user.id,studioConnection=this._hass.connection;
const showOverview=rows=>{
  overviewRows=rows;
  controlOverview.replaceChildren(controlCenterView(controlCenterModel(rows,boardReadModel(this.baseConfig)),document,name=>screenLayoutSketch(this.baseConfig?.profiles?.[name]),screenSearch));
};
const quickSchedule=quickDeviceTimePlan({
  getConfig:()=>this.baseConfig,
  onAdvanced:device=>jumpStudio("plan",devicePlanKey(device)),
  save:async (base,row,entries,idleEnabled)=>{
    const valid=()=>e.isConnected&&!remoteEdit&&!controlActions.switching&&
      this._hass.user?.id===studioUser&&this._hass.user?.is_admin===true&&
      this._hass.connection===studioConnection&&studioConnection?.connected!==false;
    if(base!==this.baseConfig||!valid()||save.disabled||planChanged())throw Error("changed");
    save.disabled=saveShared.disabled=remoteButton.disabled=true;
    try{
      const latest=await this._hass.callWS({type:"tiny_liveboard/control_snapshot"});
      if(base!==this.baseConfig||!valid()||planChanged())throw Error("changed");
      const fresh=Array.isArray(latest)?latest.find(item=>item.device===row.device):null;
      if(!fresh||fresh.online!==true||fresh.locked!==false)throw Error("offline");
      let request;
      if(entries)request=deviceTimePlanUpdate(base,fresh,entries);
      else {
        const idle_clock_devices={...base.idle_clock_devices};
        if(idleEnabled)idle_clock_devices[fresh.device]=true;
        else delete idle_clock_devices[fresh.device];
        request={type:"tiny_liveboard/save",expected_revision:base._revision??0,config:{...base,idle_clock_devices}};
      }
      const config=await this._hass.callWS(request);
      if(!valid())throw Error("changed");
      this.baseConfig=config;
      this.cfg={...this.cfg,_revision:config._revision,screens:config.screens,schedules:config.schedules};
      if(local?.base_revision===request.expected_revision)local.base_revision=config._revision;
      originalScreens=screenAssignments.value=JSON.stringify(config.screens,null,2);
      originalRules=schedules.value=JSON.stringify(config.schedules,null,2);
      drawSchedules();
    }finally{
      save.disabled=saveShared.disabled=false;
      if(e.isConnected){updateSelection();queuePreview()}
    }
  },
});
const controlActions=controlCenterStudio({
  callWS:msg=>{
    if(this._hass.connection?.connected===false)throw Error("disconnected");
    return this._hass.callWS(msg);
  },
  boards:()=>boardReadModel(this.baseConfig).boards.values(),
  active:()=>e.isConnected&&this._hass.user?.is_admin===true&&this._hass.user.id===studioUser,
  groupActive:()=>this._hass.connection===studioConnection&&studioConnection?.connected!==false,
  localDevice:this.displayConnection?deviceId():null,
  onSnapshot:showOverview,
  showSchedule:row=>{
    if(!quickSchedule.show(row))jumpStudio("plan",row?.device);
  },
  onScreenChange:row=>{if(!quickSchedule.show(row,false))quickSchedule.close()},
});
const pickedTarget=()=>targets.find(row=>row.device===target.value);
const queuePreview=()=>{
  if(previewFrame)return;
  previewFrame=requestAnimationFrame(()=>{
    previewFrame=0;
    if(!e.isConnected||!live.isConnected)return;
    const remote=pickedTarget();
    const simulated=!remoteEdit&&simulatedSize.value?simulatedSize.value.split("x").map(Number):[];
    const width=simulated[0]||remote?.metrics.viewport.width||this.clientWidth;
    const height=simulated[1]||remote?.metrics.viewport.height||this.clientHeight;
    if(!width||!height)return;
    const cfg=capture(), current=JSON.stringify(cfg),signature=JSON.stringify([cfg,width,height,remote?.profile]);
    cleanSignature??=current;
    savePlan.disabled=!!remoteEdit||save.disabled||!planChanged();
    editStatus.textContent=!remoteEdit&&planChanged()?"Skærmplan ikke gemt":cfg.widgets.length!==widgets.length?"Ufærdigt element":current===cleanSignature?"Ingen ændringer":remoteEdit?.token?"Live · afventer gemning":"Ikke gemt";
    if(remoteEdit?.token&&signature!==sentSignature){
      sentSignature=signature;
      remoteEdit.preview(cfg);
      if(remoteCaption.value!==input.value)remoteCaption.value=input.value;
    }
    if(!layout.clientWidth)dimensions.textContent=width+" × "+height+" px";
    if(signature===previewSignature){fitLayoutPreview();return}
    previewSignature=signature;
    live.style.width=width+"px";live.style.height=height+"px";
    live._hass=this._hass;
    const profile=remote?.profile||this.profileName||"";
    const profileChanged=live.previewProfile!==profile;
    live.previewProfile=profile;
    if(live.cfg){live.applyConfig(cfg);if(profileChanged)void live.updateNews();}
    else {live.cfg=cfg;live.render()}
  });
};
const editStatus=document.createElement("output");editStatus.setAttribute("role","status");let cleanSignature;
const canvasTools=document.createElement("nav"),targetContext=document.createElement("div");
canvasTools.className="studio-layout-shortcuts";canvasTools.setAttribute("aria-label","Genveje til layout");
targetContext.className="studio-target-context";
const targetTitle=document.createElement("strong"),targetState=document.createElement("span");
targetState.hidden=true;targetContext.append(targetTitle,targetState);
const liveIndicator=document.createElement("span");
liveIndicator.className="studio-live-indicator";liveIndicator.hidden=true;
let jumpStudio=()=>{};
const fitButton=document.createElement("button");
fitButton.type="button";
let fitPortrait=true;
fitButton.onclick=()=>{fitPortrait=!fitPortrait;fitLayoutPreview()};
const fitLayoutPreview=()=>{
  const stage=live.shadowRoot.querySelector(".stage"),board=live.shadowRoot.querySelector(".board");
  if(!stage?.clientWidth||!layout.clientWidth)return;
  const compactPortrait=e.dataset.compact==="true"&&stage.clientHeight>stage.clientWidth;
  fitButton.hidden=!compactPortrait;
  fitButton.textContent=fitPortrait?"Forstør":"Hele tavlen";
  fitButton.setAttribute("aria-label",fitPortrait?"Forstør forhåndsvisning":"Vis hele tavlen");
  const freeHeight=canvas.clientHeight-canvasTools.offsetHeight-previewHeading.offsetHeight-cardLibrary.offsetHeight-42;
  const bound=Math.max(100,Math.floor(freeHeight*stage.clientWidth/stage.clientHeight));
  layout.style.maxWidth=compactPortrait&&fitPortrait?bound+"px":"960px";
  layout.style.marginInline=compactPortrait?"auto":"";
  const scale=layout.clientWidth/stage.clientWidth;
  live.style.transform="translate("+(-board.offsetLeft*scale)+"px,"+(-board.offsetTop*scale)+"px) scale("+scale+")";
  const sameSize=stage.clientWidth===live.clientWidth&&stage.clientHeight===live.clientHeight;
  dimensions.textContent="Skærm "+live.clientWidth+" × "+live.clientHeight+" px"+
    (sameSize?"":" · layout "+stage.clientWidth+" × "+stage.clientHeight+" px")+
    " · "+Math.max(1,Math.round(scale*100))+" %";
};
live.afterLayout=(width,height,boxes)=>{
  if(!width||!height)return;
  layout.style.aspectRatio=width+" / "+height;
  fitLayoutPreview();
  displayedCameraBoxes=boxes;
  redraw();
};
const updateSelection=()=>{
  const row=pickedTarget(), editing=!!remoteEdit;
  targetTitle.textContent=row?.name||target.selectedOptions[0]?.textContent||"Valgt skærm";
  targetState.hidden=!row;
  targetState.dataset.state=row?.online===true?"online":"offline";
  targetState.textContent=row?.online===true?"Online":"Offline";
  liveIndicator.hidden=!remoteEdit?.token;
  liveIndicator.textContent="● Live-redigering aktiv";
  templateGallery?.refresh();
  target.disabled=editing;
  shortcuts?.refresh();
  simulatedSize.disabled=editing;
  updateTargets.disabled=editing;
  openTargetLog.disabled=!row?.online||openingTargetLog;
  remoteButton.hidden=editing;
  remoteButton.disabled=!row?.online||row.device===local?.device||editing||!this._hass.connection?.subscribeMessage;
  cancelButton.hidden=!editing;
  captionLabel.hidden=!editing;
  remoteCaption.disabled=editing&&!remoteEdit.token;
  naming.hidden=editing||!row;
  controlOverview.hidden=editing;
  controlActions.setLocked(editing);
  if(overviewRows!==null)showOverview(overviewRows);
  const screenBoards=Object.keys(this.baseConfig.profiles||{}).map(name=>({id:liveboardId(this.baseConfig,name),title:boardLabel(name)})).filter(item=>item.id);
  const eventTarget=row&&!editing?row.device:"";
  rotationEditor.refresh(eventTarget,this.baseConfig,screenBoards);
  eventEditor.refresh(eventTarget,this.baseConfig,screenBoards);
  if(row&&!editing){
    deviceName.value=row.name||"";primary.checked=!!row.primary;
    deviceBoard.replaceChildren(new Option("Brug eksisterende skærmplan eller standard",""));
    for(const name of Object.keys(this.baseConfig.profiles||{}).sort()){
      const id=liveboardId(this.baseConfig,name);
      if(id)deviceBoard.add(new Option(boardLabel(name),id));
    }
    deviceBoard.value=this.baseConfig._liveboard_assignments?.[row.device]||"";
    deviceBoardSave.disabled=savingDeviceBoard;

    const m=row.metrics,size=m.resolution||m.screen;
    targetInfo.textContent=(boardLabel(row.profile)||"Standardprofil")+" · "+size.width+" × "+size.height+
      " skærmpixel · DPR "+m.dpr+" · "+m.orientation+" · "+m.version+" · "+m.browser+(m.error?" · "+m.error:"");
  }
  save.textContent=editing||local?"Gem på skærm":"Gem";
  save.setAttribute("aria-label",editing?"Gem på målskærm":local?"Gem på denne skærm":"Gem");
  if(tabs[0]){
    for(const tab of tabs){tab.button.hidden=editing&&!tab.live;tab.option.disabled=editing&&!tab.live}
    if(editing)openTab("Layout");
  }
};
target.onchange=()=>{targetLogStatus.textContent="";deviceBoardStatus.textContent="";updateSelection();queuePreview()};
updateTargets.onclick=async()=>{
  if(remoteEdit)return;
  updateTargets.disabled=true;
  const previousOverview=overviewRows;
  try{
    const rows=await this._hass.callWS({type:"tiny_liveboard/client_list"});
    if(!e.isConnected||remoteEdit)return;
    if(overviewRows===previousOverview)overviewRows=rows;
    let selected=target.value;
    targets=rows.filter(row=>row.metrics?.viewport?.width>0&&row.metrics?.viewport?.height>0);
    if(initialTargets)selected=local?.device||targets.find(row=>row.primary)?.device||(targets.length===1?targets[0].device:selected);
    initialTargets=false;
    target.replaceChildren(new Option(local?(local.name||"Denne skærm")+" (her)":"Fælles layout",local?.device||""));
    for(const row of targets){
      if(row.device===local?.device)continue;
      const size=row.metrics.viewport;
      target.add(new Option((row.name||row.device.slice(0,8))+" · "+size.width+" × "+size.height+" · "+(row.online?"online":"offline"),row.device));
    }
    target.value=targets.some(row=>row.device===selected)?selected:local?.device||"";
    updateSelection();
    queuePreview();
  }catch{
    if(overviewRows===previousOverview){overviewRows=null;controlOverview.textContent="Skærmstatus kunne ikke hentes."}
    remoteMessage.textContent="Skærmregistreringen kunne ikke hentes.";
  }finally{updateTargets.disabled=!!remoteEdit}
};
nameSave.onclick=async()=>{
  try{
    await this._hass.callWS({type:"tiny_liveboard/client_name",device:target.value,name:deviceName.value,primary:primary.checked});
    remoteMessage.textContent="Skærmnavn gemt.";
    updateTargets.click();
  }catch(error){remoteMessage.textContent=error?.message||"Skærmnavnet kunne ikke gemmes."}
};
remoteButton.onclick=()=>{
  if(controlActions.switching||quickSchedule.saving){remoteMessage.textContent="Vent på svar fra skærmen.";return}
  if(remoteEdit||renameBoard.disabled||!pickedTarget()?.online||pickedTarget().device===local?.device)return;
  remoteOriginal={...editorState(),cleanSignature};
  remoteMessage.textContent="Forbinder til målskærmen…";
  const device=target.value;
  remoteEdit=new RemoteEdit(this,device,event=>{
    if(event.type==="begin"){
      const row=pickedTarget();
      row.metrics.viewport=event.viewport;
      row.profile=event.profile;
      applyProfile({...this.baseConfig,...event.layout,kiosk:event.kiosk||"",camera0:event.camera0||"",camera1:event.camera1||""},false);
      undoStack.length=0;redoStack.length=0;cleanSignature=JSON.stringify(capture());
      remoteCaption.value=input.value;
      sentSignature=JSON.stringify([capture(),event.viewport.width,event.viewport.height,row.profile]);
      updateSelection();
      remoteMessage.textContent="Live på "+(row.name||row.device.slice(0,8))+(event.profile?" · "+event.profile:"");
      queuePreview();
    }else if(event.type==="target"){
      pickedTarget().metrics.viewport=event.viewport;
      queuePreview();
    }else if(event.type==="invalid"){
      remoteMessage.textContent=event.message;
    }else{
      remoteEdit=null;
      if(remoteOriginal){
        selection=remoteOriginal.selection;
        applyProfile(remoteOriginal.config,false,remoteOriginal.draft);
        cleanSignature=remoteOriginal.cleanSignature;
      }
      remoteOriginal=null;
      undoStack.length=0;redoStack.length=0;
      updateSelection();
      remoteMessage.textContent=event.message||"Live-session afsluttet.";
      queuePreview();
    }
  });
  updateSelection();
  void remoteEdit.begin();
};
cancelButton.onclick=()=>remoteEdit?.cancel();
e.refreshPreview=hass=>{if(live.cfg){live._hass=hass;live.refresh()}};
const previewObserver=new ResizeObserver(()=>{workspace.resize();queuePreview()});
previewObserver.observe(this);
previewObserver.observe(e);previewObserver.observe(layout);
const dispose=e.dispose;
let weekTimer;
studioConnection?.addEventListener?.("disconnected",controlActions.closeGroups);
e.dispose=()=>{studioConnection?.removeEventListener?.("disconnected",controlActions.closeGroups);controlActions.dispose();clearInterval(weekTimer);remoteEdit?.cancel();dispose();previewObserver.disconnect();cancelAnimationFrame(previewFrame);previewHost.remove()};
e.addEventListener("input",queuePreview);
e.addEventListener("change",queuePreview);
e.addEventListener("click",queuePreview);
layout.addEventListener("pointermove",event=>{if(event.buttons)queuePreview()});
e.addEventListener("pointerup",queuePreview);
const nav=document.createElement("nav");nav.className="studio-nav";nav.setAttribute("aria-label","Studio sektioner");
const group=(name,...controls)=>{
  const panel=details(name);
  panel.append(...controls);
  return panel;
};
const titleField=document.createElement("input"),titleLabel=document.createElement("label");
titleField.maxLength=64;
titleLabel.textContent="Nyt visningsnavn ";titleLabel.append(titleField);
const titleStatus=document.createElement("output");titleStatus.setAttribute("role","status");
const renameBoard=command("Omdøb LiveBoard",async()=>{
  const name=profileSelect.value,board=liveboardId(this.baseConfig||{},name),title=titleField.value.trim();
  if(remoteEdit){titleStatus.textContent="Afslut live-redigeringen først.";return}
  if(!board){titleStatus.textContent="Vælg et allerede gemt layout.";return}
  if(!title){titleStatus.textContent="Skriv det nye visningsnavn.";return}
  renameBoard.disabled=true;
  const revision=this.baseConfig._revision??0;
  try{
    const config=await this._hass.callWS({type:"tiny_liveboard/rename_liveboard",
      board,title,expected_revision:revision});
    this.baseConfig=config;
    this.cfg={...this.cfg,_revision:config._revision,_liveboard_titles:config._liveboard_titles};
    if(local?.base_revision===revision)local.base_revision=config._revision;
    const selected=profileSelect.value;
    refreshProfiles();profileSelect.value=selected;
    const pendingAssignment=deviceBoard.value;
    drawSchedules();updateSelection();
    if([...deviceBoard.options].some(option=>option.value===pendingAssignment))deviceBoard.value=pendingAssignment;
    titleStatus.textContent="Navnet er gemt. Links og skærmplaner er uændrede.";
  }catch(error){titleStatus.textContent=error?.message||"Navnet kunne ikke gemmes."}
  finally{renameBoard.disabled=false}
});
profileSelect.addEventListener("change",()=>{titleField.value=boardLabel(profileSelect.value);titleStatus.textContent=""});
const profileSettings=group("Gemte layouts",profileSelect,profileName,profileLoad,profileSave,profileDelete,openLiveboard,titleLabel,renameBoard,titleStatus,profileAccess);
profileSettings.open=true;
const assignmentSettings=group("Skærmtilknytning",screenEditor,group("Skærmtilknytning som JSON",screenLabel));
const planHelp=document.createElement("small");
planHelp.textContent="Vælg skærmlink, se ugens skift, og gem kun tidsplanen. Dit layoutudkast forbliver uændret.";
const scheduleSettings=group("Tidsplan · TimeSwitch",savePlan,planHelp,timeSwitch.root,scheduleLabel);
scheduleSettings.ontoggle=()=>{
  clearInterval(weekTimer);
  if(!scheduleSettings.open||!e.isConnected)return;
  timeSwitch.tick();
  weekTimer=setInterval(()=>timeSwitch.tick(),10000);
};
const cameraMotion=group("Bevægelse og zoner",motionSettings);
const cameraMedia=group("Optagelse, lager og adgang",mediaSettings);
const checkNews=document.createElement("button"), newsReport=document.createElement("output");
checkNews.textContent="Kontrollér gemte nyhedskilder";
newsReport.setAttribute("role","status");
checkNews.onclick=async()=>{
  checkNews.disabled=true;
  newsReport.textContent="Henter kildestatus…";
  try{
    const result=await this._hass.callWS({type:"tiny_liveboard/news",profile:live.newsProfileName()});
    recordNews("studio","news_check",result);
    const status=Object.entries(result.status||{}).map(([name,info])=>{
      const label=name.replace(/ · [a-f0-9]{10}$/,"");
      return label+" · "+(info.ok?info.count+" artikler":info.error||"Utilgængelig");
    });
    newsReport.textContent=status.join("\n")||"Denne profil har ingen gemte kilder.";
  }catch(error){this.debug("news_check",errorKind(error));newsReport.textContent="Nyhedsforbindelsen er utilgængelig."}
  finally{checkNews.disabled=false}
};
newsReport.style.cssText="display:block;white-space:pre-line;overflow-wrap:anywhere";
newsSources.prepend(checkNews,newsReport);
const sharedNews=group("Nyhedskilder",newsSources);
sharedNews.open=true;
const newsStyle=group("Standardbjælkens udseende og hastighed",newsDisplay);
const help=details("Hjælp til opsætning af en ekstra skærm");const steps=["Opret en almindelig bruger i Home Assistant under Indstillinger → Personer → Brugere. Brug ikke administratorens login på vægpanelet.","Åbn Tiny LiveBoard uden skærmparameter som administrator. Vælg kameraer, layout og tema i Studio.","Under Kameraer → Optagelse, lager og adgang: vælg bruger, aktivér kameraoptagelse for de relevante kameraer, og giv kun de nødvendige tilladelser.","Under Skærme og tidsplan: skriv et layoutnavn, tryk Gem layout, og tildel et unikt skærm-ID i feltet Skærm-ID → gemt layout.","Tryk Gem nederst i Studio. Log ind som den nye bruger på den anden enhed og åbn skærmens adresse.","Aktivér eventuelt kiosk i profilen. Kiosk skjuler LiveBoards værktøjer, ikke nødvendigvis Home Assistants menu. Kontrollér skærmstatus under Diagnostik."];const ol=document.createElement("ol");for(const step of steps){const li=document.createElement("li");li.textContent=step;ol.append(li)}help.append(ol);const screen=document.createElement("input");screen.placeholder="Skærm-ID, fx kitchen";const url=document.createElement("input");url.readOnly=true;const update=()=>{const id=screen.value.trim();url.value=id?location.origin+"/tiny-liveboard?screen="+encodeURIComponent(id):""};screen.oninput=update;const copy=document.createElement("button");copy.type="button";copy.textContent="Kopiér skærmadresse";copy.onclick=async()=>{if(!url.value)return;try{await navigator.clipboard.writeText(url.value);copy.textContent="Kopieret"}catch{url.select();copy.textContent="Markér og kopiér adressen"}};help.append(screen,url,copy);

const sourceSettings=group("Nyheder",sharedNews);
const calendarHelp=document.createElement("p");
calendarHelp.textContent="Vælg din delte kalender både på listen og som standard. Google-kontoen i Home Assistant skal have ret til at ændre aftaler på den delte kalender, og integrationen skal have læse- og skriveadgang.";
const googleSetup=document.createElement("a");
googleSetup.href="https://www.home-assistant.io/integrations/google/";
googleSetup.target="_blank";googleSetup.rel="noopener noreferrer";googleSetup.textContent="Opsæt Google Kalender ↗";
const calendarSettings=group("Kalender",calendarHelp,calendarLabel,calendarWriteLabel,googleSetup);
const cameraSettings=group("Kameraer",cameraSources,cameraMotion,cameraMedia);
const driveReport=document.createElement("output");
driveReport.setAttribute("role","status");
const driveStates={account_unavailable:"Google Drev-kontoen er utilgængelig",queue_full:"Uploadkøen er fuld",
  queue_unavailable:"Uploadkøen kunne ikke gemmes",retry_pending:"Upload afventer et nyt forsøg",
  local_file_missing:"En fil mangler lokalt",uploading:"Uploader",uploaded:"Seneste upload lykkedes"};
const checkDrive=command("Vis status for Google Drev",async()=>{
  try{
    const result=await this._hass.callWS({type:"tiny_liveboard/drive_status"});
    driveReport.textContent=result.enabled?
      (driveStates[result.status]||"Klar")+" · "+result.pending+" filer i kø":
      "Automatisk upload er slået fra. Den kan aktiveres i integrationens indstillinger.";
  }catch{driveReport.textContent="Status kunne ikke hentes."}
});
const targetDiagnostics=group("Målskærmens testlog",targetLogHelp,openTargetLog,targetLogStatus);
targetDiagnostics.open=true;
const resetGroup=details("Nulstil layout på alle skærme");
const resetExplanation=document.createElement("p");
resetExplanation.textContent="Genskaber standardlayoutet i alle profiler og på alle skærme. Placeringer og tilføjede widgets fjernes. Kameraopsætning, temaer, nyhedskilder, navne og optagelser bevares.";
const resetConfirm=document.createElement("input"), resetLabel=document.createElement("label");
resetConfirm.type="checkbox";resetLabel.append(resetConfirm,document.createTextNode(" Jeg vil nulstille alle gemte layouts"));
const resetResult=document.createElement("output");
resetResult.setAttribute("role","status");
const resetButton=command("Nulstil alle layouts",async()=>{
  if(!resetConfirm.checked)return;
  resetButton.disabled=true;
  try{
    const config=await this._hass.callWS({type:"tiny_liveboard/reset_layouts",expected_revision:this.baseConfig?._revision||0});
    this.debug("layout_reset","confirmed");
    e.dispose();e.remove();
    this.applyConfig(this.setBaseConfig(config));
    this.layoutResetMessage="Alle skærmes layouts er nulstillet.";
    this.openStudio();
  }catch(error){
    resetResult.textContent=error?.message||"Layoutet kunne ikke nulstilles.";
    resetButton.disabled=false;
  }
});
resetConfirm.onchange=()=>{resetButton.disabled=!resetConfirm.checked};
resetButton.disabled=true;
resetGroup.append(resetExplanation,resetLabel,resetButton,resetResult);
const templatePanel=details("Layoutskabeloner");
templatePanel.classList.add("studio-template-panel");
const applyTemplateDraft=patch=>{
  if(remoteEdit)return;
  snapshot();
  if(patch.theme){
    for(const [key,value] of Object.entries(patch.theme)){
      if(inputs[key])inputs[key].value=String(value);
    }
    inputs.boardTheme.dispatchEvent(new Event("change",{bubbles:true}));
  }
  draft=cloneConfig(patch.layout);
  custom.checked=true;
  dockNews.value=patch.dockNews;
  widgets.splice(0,widgets.length,...cloneConfig(patch.widgets));
  for(const [id,visible] of Object.entries(patch.visibility))layerInputs[id].visible.checked=visible;
  multiSelection.clear();
  selection=widgets.length?"w0":"c0";
  drawWidgets();
  queuePreview();
};
templateGallery=templatePicker(document,{
  onBrowse:open=>{body.dataset.templateLibrary=String(open);if(open)workspace.show("controls");queuePreview()},
  readDraft:()=>capture(true),
  // Do not save an automatically picked entity into a new template.
  readWeather:()=>widgets.find(w=>w.kind==="wall-weather"&&/^weather\.[a-z0-9_]+$/.test(w.entity||""))?.entity||"",
  canApply:()=>!remoteEdit,
  onApply:applyTemplateDraft,
});
templatePanel.append(templateGallery.root);
templatePanel.ontoggle=()=>{if(templatePanel.open)templateGallery.refresh();else templateGallery.close()};
const wallDesign=details("Vægpanel fra dine billeder");
const wallHelp=document.createElement("p");
wallHelp.textContent="To kameraer side om side, fire informationskort, dato og ur øverst og nyheder nederst. Valget ændrer Studio-udkastet og kan fortrydes.";
wallDesign.append(wallHelp,command("Anvend vægpanellayout",()=>{
  const config=capture();
  const existing=config.widgets.find(w=>w.kind==="wall-weather"&&/^weather\.[a-z0-9_]+$/.test(w.entity||""))?.entity;
  applyProfile({...config,...wallPreset(config,existing)});
  selection="c0";drawWidgets();queuePreview();
}));
const googleSettings=details("Google-konto");
let privateGooglePanel;
googleSettings.addEventListener("toggle",()=>{if(!googleSettings.open)privateGooglePanel?.clearPrivatePreview()});
const openGoogleSettings=command("Åbn Google-indstillinger",async()=>{
  openGoogleSettings.disabled=true;
  try{
    const module=await import("./google-link.js?v=0.1.81");
    if(!e.isConnected)return;
    privateGooglePanel=module.googleAccountPanel({callWS:msg=>this._hass.callWS(msg)},{
      active:()=>e.isConnected&&googleSettings.open&&!googleSettings.closest("[hidden]")&&!remoteEdit&&
        this._hass.user?.id===studioUser&&this._hass.user.is_admin===true&&
        this._hass.connection===studioConnection&&studioConnection?.connected!==false,
      profiles:()=>Object.keys(this.baseConfig?.profiles||{}).map(name=>[name,liveboardTitle(this.baseConfig,name)])
    });
    openGoogleSettings.replaceWith(privateGooglePanel);
  }catch{openGoogleSettings.textContent="Google-indstillinger kunne ikke åbnes. Prøv igen.";
    openGoogleSettings.disabled=false;}
});
googleSettings.append(openGoogleSettings,googleCalendarSettings(document,{
  active:()=>e.isConnected&&googleSettings.open&&!googleSettings.closest("[hidden]")&&!remoteEdit&&
    this._hass.user?.id===studioUser&&this._hass.user.is_admin===true&&
    this._hass.connection===studioConnection&&studioConnection?.connected!==false,
  call:msg=>this._hass.callWS(msg),
  onSaved:()=>this.invalidateGoogleBusy()
}));
const controlPanel=document.createElement("div");
controlPanel.className="studio-screen-quick";
controlPanel.dataset.full="true";
const quickLinks=document.createElement("div");
quickLinks.className="studio-screen-actions";
quickLinks.append(command("Redigér layout",()=>jumpStudio("layout")),
  command("Designbibliotek",()=>jumpStudio("design")),command("Tema",()=>jumpStudio("theme")));
controlPanel.append(controlActions.root,quickSchedule.root,quickLinks);
scheduleSettings.open=true;
const screenWorkspace=document.createElement("div");
screenWorkspace.className="studio-screen-workspace";
screenWorkspace.append(controlPanel,controlOverview,profileSettings,scheduleSettings);
const namingSettings=group("Registreret skærm",naming);
for(const block of [assignmentSettings,namingSettings])block.dataset.full="true";
screenWorkspace.append(assignmentSettings);
if(matchMedia("(max-width:660px)").matches){
  profileSettings.open=false;
  scheduleSettings.open=false;
}
scheduleSettings.classList.add("studio-screen-schedule");
assignmentSettings.classList.add("studio-screen-assignment");
const themeSettings=group("Tema",themePanel);
const layoutTools=group("Avanceret · lag og præcis placering",layerPanel,settings);
const advancedScreens=group("Avanceret · opsætning og backup",namingSettings,
  group("Skærmens drift",kl,...nightFields),group("Backup",backup),resetGroup,help);
const tabs=[
  {name:"Layout",icon:"view-dashboard-outline",controls:[templatePanel,themeSettings,inspector,widgetPanel,layoutTools,group("Standardbjælke",newsStyle,captionLabel),wallDesign],live:true},
  {name:"Datakilder",icon:"database-outline",controls:[sourceSettings,calendarSettings,cameraSettings,command("Gem fælles datakilder",()=>saveLayout(true))]},
  {name:"Skærme og tidsplan",icon:"monitor-dashboard",controls:[screenWorkspace,googleSettings,saveShared,advancedScreens]},
  {name:"Indstillinger",icon:"cog-outline",controls:[screenSelftest(msg=>{
    if(this._hass.user?.id!==studioUser||this._hass.user.is_admin!==true||this._hass.connection!==studioConnection)throw new Error("Studio is no longer authorized");
    return this._hass.callWS(msg);
  },()=>pickedTarget()?.device)]},
  {name:"Diagnostik",icon:"information-outline",controls:[targetDiagnostics,diagnosticsPanel(frontendVersion,()=>this.watchCameraDiagnostics()),targetInfo,systemCheck,systemReport,monitorButton,monitor,checkDrive,driveReport],live:true},
];
sourceSettings.open=true;
const navSelect=document.createElement("select");
navSelect.className="studio-nav-select";
navSelect.setAttribute("aria-label","Studio sektion");
const body=document.createElement("div"),panels=document.createElement("div"),canvas=document.createElement("div");
body.className="studio-body";panels.className="studio-panel-stack";canvas.className="studio-canvas";
canvas.setAttribute("role","region");
canvas.setAttribute("aria-label","Layoutforhåndsvisning");
const narrowViews=document.createElement("div"),showPreview=document.createElement("button"),showControls=document.createElement("button");
narrowViews.className="studio-compact-views";
narrowViews.setAttribute("role","group");
narrowViews.setAttribute("aria-label","Layoutvisning");
showPreview.type=showControls.type="button";
showPreview.textContent="Forhåndsvisning";showControls.textContent="Indstillinger";
narrowViews.append(showPreview,showControls);
const workspace=studioWorkspace(e,body,canvas,panels,narrowViews,showPreview,showControls,queuePreview);
showPreview.addEventListener("click",()=>templateGallery.close());
const openTab=name=>{
  if(name!=="Layout")templateGallery.close();
  const selected=tabs.find(entry=>entry.name===name&&!entry.button.hidden);
  if(!selected)return;
  for(const entry of tabs){
    entry.panel.hidden=entry!==selected;
    entry.button.setAttribute("aria-pressed",String(entry===selected));
  }
  navSelect.value=name;
  e.dataset.screenHome=String(name==="Skærme og tidsplan");
  workspace.section(name);
  shortcuts?.select(name==="Layout"?"layout":name==="Skærme og tidsplan"?"screens":"");
  if(name==="Skærme og tidsplan")void controlActions.refresh();
  else {quickSchedule.close();controlActions.closeGroups();privateGooglePanel?.clearPrivatePreview();}
  if(name==="Layout"&&templatePanel.open)templateGallery.refresh();
  if(scheduleSettings.open)timeSwitch.tick();
  queuePreview();
};
navSelect.onchange=()=>openTab(navSelect.value);
profileSave.addEventListener("click",()=>{drawSchedules()});
profileDelete.addEventListener("click",()=>{drawSchedules()});
for(const tab of tabs){
  tab.panel=document.createElement("section");
  tab.panel.className="studio-section";
  if(tab.name==="Skærme og tidsplan")tab.panel.dataset.section="screens";
  if(tab.name==="Layout")tab.panel.dataset.section="layout";
  tab.panel.setAttribute("aria-label",tab.name);
  tab.panel.append(...tab.controls);
  tab.button=document.createElement("button");
  tab.button.type="button";
  const icon=document.createElement("ha-icon");
  icon.setAttribute("aria-hidden","true");
  icon.setAttribute("icon","mdi:"+tab.icon);
  tab.button.append(icon,document.createTextNode(" "+tab.name));
  tab.button.onclick=()=>openTab(tab.name);
  tab.option=new Option(tab.name,tab.name);
  navSelect.add(tab.option);
  nav.append(tab.button);
  panels.append(tab.panel);
}
const diagnostics=document.createElement("p"), metrics=deviceMetrics(this);
diagnostics.textContent="Frontend "+metrics.version+" · "+metrics.browser+" · "+metrics.viewport.width+" × "+metrics.viewport.height+" · DPR "+metrics.dpr+(metrics.error?" · "+metrics.error:"");
tabs.find(tab=>tab.name==="Diagnostik").panel.prepend(diagnostics);
const header=document.createElement("header"), heading=document.createElement("div");
header.className="studio-header";heading.className="studio-heading";
close.textContent="×";close.title="Luk Studio";close.setAttribute("aria-label","Luk");
close.className="studio-action-icon";
heading.append(title,close);
const navigationRow=document.createElement("div");
navigationRow.className="studio-navigation-row";
navigationRow.append(nav,navSelect,narrowViews,previewControls);
title.append(liveIndicator);
header.append(heading,navigationRow);
const footer=document.createElement("div"),actions=document.createElement("div"),statusRow=document.createElement("div");
footer.className="studio-footer";actions.className="studio-actions";statusRow.className="studio-status";
for(const button of historyBar.querySelectorAll("button")){
  const [glyph,...label]=button.textContent.split(" ");
  button.textContent=glyph;button.title=label.join(" ");button.setAttribute("aria-label",button.title);button.className="studio-action-icon";
}
save.className="studio-save";
actions.append(historyBar,save);
statusRow.append(editStatus,profileStatus,remoteMessage);
footer.append(statusRow,actions);
layout.prepend(previewHost);
const previewHeading=document.createElement("div");
const mediaStudioOwner=this._hass.user?.id;
const canAddMediaWidget=()=>!!mediaStudioOwner&&e.isConnected&&!remoteEdit&&!save.disabled&&
  this._hass.user?.is_admin===true&&this._hass.user.id===mediaStudioOwner&&widgets.length<22;
const studioMedia=this.mediaButton({
  canAddWidget:canAddMediaWidget,
  addWidget:entity=>{
    if(!canAddMediaWidget()||!/^media_player\.[a-z0-9_]+$/.test(entity)||
      !hasOwn(this._hass.states||{},entity))return false;
    add("lovelace",{type:"media-control",entity});
    return true;
  },
});
previewHeading.className="studio-preview-heading";previewHeading.append(targetContext,dimensions,testCards,studioMedia,fitButton);
for(const [id,label,accessible] of [["layout","Lærred","Vis layoutlærred"],["add","Tilføj","Vis elementbibliotek"],
    ["layers","Lag","Vis lagoversigt"],["properties","Egenskaber","Vis elementindstillinger"],["design","Design","Vis designbibliotek"]]){
  const button=command(label,()=>jumpStudio(id));
  button.setAttribute("aria-label",accessible);
  if(id==="design")button.dataset.desktop="true";
  canvasTools.append(button);
}
canvas.append(canvasTools,previewHeading,cardLibrary,layout,placement.bar,placement.coordinates);
body.append(canvas,panels);
jumpStudio=(id,device)=>{
  const screens=["screens","profiles","plan"].includes(id);
  if(remoteEdit&&(screens||id==="design"))return;
  openTab(screens?"Skærme og tidsplan":"Layout");
  const panel={profiles:profileSettings,plan:scheduleSettings,design:templatePanel,
    layers:layerPanel,properties:inspector,screens:screenWorkspace,add:widgetPanel,theme:themeSettings}[id];
  if(id==="layers")layoutTools.open=true;
  if(id!=="design")templateGallery.close();
  if(id==="layout"){templatePanel.open=false;workspace.show("preview")}
  if(id==="plan"&&device){
    const select=timeSwitch.root.querySelector("select");
    if(select&&[...select.options].some(o=>o.value===device)){
      select.value=device;
      select.dispatchEvent(new Event("change",{bubbles:true}));
    }
  }
  if(panel){
    if(!screens)workspace.show("controls");
    if(panel.tagName==="DETAILS")panel.open=true;
    if(id==="design"){
      templateGallery.refresh();
      const gallery=templateGallery.root.querySelector(".tl-library");
      if(gallery.hidden)templateGallery.root.querySelector('button[aria-expanded]').click();
    }
    requestAnimationFrame(()=>{
      if(!panel.isConnected)return;
      (id==="design"?templateGallery.root.querySelector(".tl-library"):panel).scrollIntoView({block:"start"});
      if(["add","layers","properties"].includes(id))panel.querySelector("summary")?.focus({preventScroll:true});
    });
  }
  shortcuts.select(id);
};
shortcuts=studioShortcuts({target,body,footer,go:jumpStudio});
e.replaceChildren(header,body,footer);
this.shadowRoot.append(e);
this.boardSwitch?.refresh();
workspace.resize();
if(local){
  applyProfile({...this.cfg,...local.layout,camera0:local.camera0||"",camera1:local.camera1||""},false);
  target.replaceChildren(new Option((local.name||"Denne skærm")+" (her)",local.device));
  target.value=local.device;
  shortcuts.refresh();
}
if(this.layoutResetMessage){
  profileStatus.textContent=this.layoutResetMessage;
  this.layoutResetMessage="";
}
const planQuery=new URLSearchParams(location.search);
if(this.studioRequested&&planQuery.get("timeswitch")==="1"){
  openTab("Skærme og tidsplan");
  scheduleSettings.open=true;
  const planPicker=timeSwitch.root.querySelector("select");
  if([...planPicker.options].some(o=>o.value===planQuery.get("plan"))){
    planPicker.value=planQuery.get("plan");
    planPicker.dispatchEvent(new Event("change"));
  }
  requestAnimationFrame(()=>scheduleSettings.scrollIntoView({block:"start"}));
}else if(this.studioRequested&&!planQuery.has("debug")&&e.dataset.compact==="true"){
  openTab("Skærme og tidsplan");
}else openTab("Layout");
updateTargets.click()
}
}
if(!customElements.get("tiny-liveboard"))customElements.define("tiny-liveboard",TinyLiveboard);
// The HACS resource and the panel may import this file with different query strings.
if(!customElements.get("tiny-liveboard-board-081"))customElements.define("tiny-liveboard-board-081",class extends TinyLiveboard {});
class TinyLiveboardPanel extends HTMLElement {
  connectedCallback(){
    this.style.cssText="display:block;position:relative;width:100%;min-height:0;overflow:hidden";
    const viewport=CSS.supports("height","100dvh")?"100dvh":"100vh";
    this.style.height="calc("+viewport+" - var(--safe-area-inset-top,0px) - var(--safe-area-inset-bottom,0px))";
    // HA can assign hass while the bootstrap module is still importing this custom element.
    if(hasOwn(this,"hass")){
      this._hass=this.hass;
      delete this.hass;
    }
    if(!this.board){
      this.board=document.createElement("tiny-liveboard-board-081");
      this.board.panelView=true;
      this.board.style.cssText="display:block;width:100%;height:100%;min-height:0";
      this.append(this.board);
    }
    if(this._hass)this.board.hass=this._hass;
  }
  set hass(value){this._hass=value;if(this.board)this.board.hass=value}
}
if(!customElements.get("tiny-liveboard-panel"))customElements.define("tiny-liveboard-panel",TinyLiveboardPanel);
if(!customElements.get("tiny-liveboard-panel-081"))customElements.define("tiny-liveboard-panel-081",class extends TinyLiveboardPanel {});
class TinyLiveboardCard extends HTMLElement {
  setConfig(config){
    const height=Number(config.height??480);
    if(!Number.isFinite(height)||height<240||height>2400)throw new Error("Tiny LiveBoard: height must be 240–2400 px");
    this.config={height,profile:typeof config.profile==="string"?config.profile:""};
    if(!this.board){
      this.board=document.createElement("tiny-liveboard-board-081");
      const card=document.createElement("ha-card");
      card.style.cssText="overflow:hidden;position:relative";
      card.append(this.board);
      this.append(card);
    }
    this.board.profileOverride=this.config.profile;this.board.style.height=height+"px";if(this.board.ready&&this.board.baseConfig)this.board.applyConfig(this.board.setBaseConfig(this.board.baseConfig));
    if(this._hass)this.board.hass=this._hass;
  }
  set hass(h){this._hass=h;if(this.board)this.board.hass=h}
  getCardSize(){return Math.ceil((this.config?.height||480)/50)}
  static getStubConfig(){return {height:480}}
}
if(!customElements.get("tiny-liveboard-card"))customElements.define("tiny-liveboard-card",TinyLiveboardCard);
window.customCards=window.customCards||[];
if(!window.customCards.some(c=>c.type==="tiny-liveboard-card"))window.customCards.push({type:"tiny-liveboard-card",name:"Tiny LiveBoard",description:"Cameras, news and Home Assistant cards",preview:false});
