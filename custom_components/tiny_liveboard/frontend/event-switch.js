// Pure per-screen EventSwitch engine. Caller supplies authorized boards and
// monotonic milliseconds. No subscriptions, timers, persistence or HA writes.
export function createEventSwitch({cooldownMs=1000,maxHoldMs=3600000}={}) {
  const active=new Map(), seen=new Map();
  let clock=0;
  const validTime=now=>Number.isSafeInteger(now)&&now>=clock;
  function prune(now){
    clock=now;
    for(const [id,event] of active)if(event.until<=now)active.delete(id);
  }
  return {
    // Rules must be trusted configuration; event IDs are strictly increasing per rule.
    trigger(rule,eventId,now,model){
      if(!validTime(now))return false;
      prune(now);
      if(!rule||typeof rule.id!=="string"||!rule.id||!Number.isSafeInteger(eventId)||eventId<0||
        typeof rule.boardId!=="string"||!model.boards.has(rule.boardId)||
        !Number.isInteger(rule.priority)||!Number.isInteger(rule.holdMs)||
        rule.holdMs<1000||rule.holdMs>maxHoldMs||!Number.isSafeInteger(now+rule.holdMs))return false;
      const previous=seen.get(rule.id);
      if(previous&&(eventId<=previous.eventId||now-previous.at<cooldownMs))return false;
      // Do not extend an existing activation during an event storm.
      if(active.has(rule.id)||(!seen.has(rule.id)&&seen.size>=256))return false;
      seen.set(rule.id,{eventId,at:now});
      active.set(rule.id,{eventId,boardId:rule.boardId,priority:rule.priority,until:now+rule.holdMs,at:now});
      return true;
    },
    release(ruleId,eventId,now){
      if(!validTime(now))return false;
      prune(now);
      const event=active.get(ruleId);
      if(!event||event.eventId!==eventId)return false;
      return active.delete(ruleId);
    },
    select(model,fallback,now,{locked=false,studio=false}={}){
      if(!validTime(now))return {selection:fallback,nextInMs:null};
      prune(now);
      if(locked||studio||!fallback||!["default","screen","device","format","rotation","schedule"].includes(fallback.source))return {selection:fallback,nextInMs:null};
      let winner=null,next=Infinity;
      for(const [id,event] of active){
        const board=model.boards.get(event.boardId);
        if(!board){active.delete(id);continue;}
        next=Math.min(next,event.until-now);
        if(!winner||event.priority>winner.event.priority||(event.priority===winner.event.priority&&event.at>winner.event.at))winner={event,board};
      }
      return {selection:winner?{profile:winner.board.name,boardId:winner.board.id,source:"event"}:fallback,nextInMs:Number.isFinite(next)?next:null};
    },
    clear(){active.clear();}
  };
}
