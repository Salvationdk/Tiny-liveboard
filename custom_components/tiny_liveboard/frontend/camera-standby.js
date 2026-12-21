import {refreshWidgetClock} from "./clocks.js?v=0.1.81";

const DEFAULT_DELAY=120000;
const options={clockStyle:"standby",clockDate:true,clockDateStyle:"full",clockSeconds:false};

export function cameraStandbyDelay(config, device){
  if(!/^[a-f0-9]{32}$/.test(device||""))return 0;
  const seconds=config?.idle_clock_devices?.[device];
  if(seconds===true)return DEFAULT_DELAY;
  return Number.isInteger(seconds)&&seconds>=30&&seconds<=1800?seconds*1000:0;
}

export function camerasQuiet(config,states){
  return [0,1].every(slot=>{
    const camera=config?.["captureRtsp"+slot]?"camera.tiny_liveboard_direct_"+slot:config?.["camera"+slot];
    const motion=states?.["binary_sensor.tiny_liveboard_camera_"+(slot+1)+"_motion"];
    const status=states?.[camera]?.state;
    return !!camera&&typeof status==="string"&&!["off","unknown","unavailable",""].includes(status)&&
      motion?.state==="off"&&motion.attributes?.camera===camera;
  });
}

export class StandbyGate {
  update(ready,quiet,wait,now){
    if(!ready||!quiet||!wait){this.since=null;return false}
    if(this.since==null||now<this.since)this.since=now;
    return now-this.since>=wait;
  }
  reset(now=null){this.since=now}
}

function overlay(board,state){
  const root=board.shadowRoot;
  if(state.dialog?.open)return state.body;
  state.dialog?.remove();
  const dialog=document.createElement("dialog"),frame=document.createElement("div"),
    body=document.createElement("div"),wake=document.createElement("button");
  dialog.setAttribute("aria-label","Standbyur");
  dialog.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;box-sizing:border-box;margin:0;padding:0;border:0;background:#050c17";
  frame.className="ha-widget";
  frame.style.cssText="position:absolute;inset:0;border:0;border-radius:0";
  body.className="widget-content";
  body.style.cssText="width:100%;height:100%;box-sizing:border-box";
  wake.type="button";
  wake.setAttribute("aria-label","Vis tavlen igen");
  wake.style.cssText="position:absolute;inset:0;width:100%;height:100%;background:transparent;border:0;color:#dce7f3;display:flex;align-items:flex-end;justify-content:center;padding-bottom:24px;touch-action:manipulation";
  wake.textContent="Tryk for at vise tavlen";
  const dismiss=event=>{
    event.preventDefault();event.stopImmediatePropagation();
    state.gate.reset(performance.now());
    dialog.close();
  };
  wake.addEventListener("click",dismiss);
  dialog.addEventListener("cancel",dismiss);
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  frame.append(body);dialog.append(frame,wake);root.append(dialog);
  dialog.showModal();
  state.dialog=dialog;state.body=body;
  return body;
}

export function refreshCameraStandby(board){
  const wait=cameraStandbyDelay(board.baseConfig,board.registeredDeviceId);
  if(!wait&&!board.cameraStandby)return;
  const state=board.cameraStandby??(board.cameraStandby={gate:new StandbyGate()});
  const ready=!!wait&&board.panelView&&board.mode==="normal"&&board.ready&&board.isConnected&&
    !document.hidden&&!board.previewMode&&!board.studioRequested&&
    board._hass?.connection?.connected===true&&
    typeof HTMLDialogElement!=="undefined"&&typeof HTMLDialogElement.prototype.showModal==="function"&&
    board.displayConnection?.editing===false&&!board.displayConnection.profileSwitch&&
    !board.shadowRoot?.querySelector(".editor")&&
    ![...board.shadowRoot.querySelectorAll("dialog[open]")].some(dialog=>dialog!==state.dialog);
  if(!state.gate.update(ready,ready&&camerasQuiet(board.cfg,board._hass.states),wait,performance.now())){
    if(state.dialog?.open)state.dialog.close();
    return;
  }
  refreshWidgetClock(overlay(board,state),options,{config:board._hass.config,states:{}});
}
