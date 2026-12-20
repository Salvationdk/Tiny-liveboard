import {createEventSwitch} from "./event-switch.js?v=0.1.75";
import {createEventIngress} from "./event-ingress.js?v=0.1.75";

// This never subscribes to an entity or switches a board itself. The caller
// supplies the current HA session's authorized state, filtered device rules and
// visible boards, then uses the existing server-checked display switch.
export function createPanelEventClient(){
  let engine,ingress,key="",targetRejection=null;
  function reset(){
    engine=createEventSwitch();
    ingress=createEventIngress(engine);
    key="";
    targetRejection=null;
  }
  reset();
  return {
    reset,
    ingest({states,rules,model,device,generation,now,paused=false}){
      if(paused||!device||!model||!Array.isArray(rules)||!rules.length){
        if(key)reset();
        return 0;
      }
      const safe=rules.filter(rule=>{
        const state=states?.[rule?.entityId]?.state;
        return rule?.enabled===true&&model.boards.has(rule.boardId)&&
          typeof state==="string"&&state!=="unknown"&&state!=="unavailable";
      });
      const next=JSON.stringify([device,generation,safe]);
      if(next!==key){reset();key=next;}
      return ingress.ingest(states,safe,model,Math.floor(now));
    },
    select(model,fallback,now){
      const result=engine.select(model,fallback,Math.floor(now));
      const target=result.selection?.profile;
      return {...result,retryAllowed:!targetRejection||
        targetRejection.profile!==target||now>=targetRejection.until};
    },
    reject(profile,now){
      if(Number.isFinite(now))targetRejection={profile,until:now+2500};
    },
  };
}
