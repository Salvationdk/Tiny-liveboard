import {rotationEntries,rotationSelection} from "./rotation.js?v=0.1.79";

const RETRY_DELAY=2500;

// A monotonic, per-display clock. Updating or measuring the screen is not a
// user pause. Real pauses (hidden, manual, Live Remote) restart the sequence.
export function createRotationClock(){
  let epoch=null,key="",blocked=null;
  return {
    reset(){epoch=null;key="";blocked=null},
    sample({model,plan,fallback,now,generation}){
      if(!Number.isFinite(now)||!model||!fallback)return null;
      const enabled=plan?.enabled===true;
      const entries=enabled?rotationEntries(model,plan.entries):[];
      const nextKey=JSON.stringify([generation,enabled,entries,fallback]);
      if(epoch===null||nextKey!==key||now<epoch){
        epoch=now;key=nextKey;blocked=null;
      }
      const {selection,nextInMs}=rotationSelection(model,plan?.entries,fallback,{
        enabled,elapsedMs:Math.floor(now-epoch),
      });
      return {selection,nextInMs,retryAllowed:!blocked||
        blocked.profile!==selection.profile||now>=blocked.until};
    },
    reject(profile,now){
      if(Number.isFinite(now))blocked={profile,until:now+RETRY_DELAY};
    },
  };
}

export function visiblePanelProfile({model,automatic,manual,active,rotating,eligible}){
  if(eligible&&manual&&model?.profiles.has(manual))return manual;
  // A rotated board is held only while it is in the latest filtered response.
  // TimeSwitch takes over through the normal guarded switch on the next tick.
  if(eligible&&!manual&&rotating&&active&&model?.profiles.has(active))return active;
  return automatic;
}
