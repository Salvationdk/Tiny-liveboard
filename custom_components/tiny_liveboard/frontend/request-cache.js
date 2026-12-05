// Per-dashboard bounded promise cache. Pending requests are shared.
export function cachedRequest(board,slot,key,load,{ttl=300000,limit=16,retry=30000,fallback={},valid=()=>true}={}){
  const cache=board[slot]??(board[slot]=new Map());
  const now=Date.now(),old=cache.get(key);
  if(old&&(old.pending||now<old.expires)){cache.delete(key);cache.set(key,old);return old.request}
  const entry={pending:true,expires:0,request:null};
  entry.request=Promise.resolve().then(load).then(value=>{
    entry.expires=Date.now()+(valid(value)?ttl:retry);return value;
  }).catch(()=>{entry.expires=Date.now()+retry;return fallback}).finally(()=>{entry.pending=false});
  cache.delete(key);cache.set(key,entry);
  while(cache.size>limit){const victim=[...cache].find(([k,v])=>k!==key&&!v.pending);if(!victim)break;cache.delete(victim[0])}
  return entry.request;
}
