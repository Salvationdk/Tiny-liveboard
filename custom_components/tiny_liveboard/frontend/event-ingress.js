// Consume authorized HA state snapshots. First snapshot is baseline only.
export function createEventIngress(engine){
  let previous=new Map(), sequence=0, initialized=false;
  return {
    reset(){previous.clear();initialized=false;engine.clear();},
    ingest(states,rules,model,now,{studio=false,locked=false}={}){
      const next=new Map();
      for(const rule of Array.isArray(rules)?rules:[]){
        if(!rule||typeof rule.entityId!=="string")continue;
        const state=states?.[rule.entityId]?.state;
        if(typeof state==="string")next.set(rule.entityId,state);
      }
      let count=0;
      if(studio||locked)engine.clear();
      if(initialized&&!studio&&!locked){
        for(const rule of Array.isArray(rules)?rules:[]){
          if(!rule||rule.enabled!==true||typeof rule.toState!=="string")continue;
          const before=previous.get(rule.entityId),after=next.get(rule.entityId);
          if(before===undefined||before===after||after!==rule.toState||["unknown","unavailable"].includes(before)||["unknown","unavailable"].includes(after))continue;
          if(rule.fromState!=null&&before!==rule.fromState)continue;
          if(engine.trigger(rule,++sequence,now,model))count++;
        }
      }
      previous=next;initialized=true;
      return count;
    }
  };
}
