// Pure rotation foundation. The caller supplies a visibility-filtered read model
// and monotonic elapsed milliseconds; no timers, persistence or network access.
export function rotationEntries(model, entries){
  if(!Array.isArray(entries))return [];
  const result=[];
  for(const entry of entries){
    const row=typeof entry?.boardId==="string"&&model.boards.get(entry.boardId);
    const seconds=entry?.seconds;
    if(!row||!Number.isInteger(seconds)||seconds<5||seconds>3600)continue;
    result.push({profile:row.name,boardId:row.id,durationMs:seconds*1000});
  }
  return result;
}

// A schedule, explicit link, manual override or live edit always wins.
// A disabled/invalid rotation returns the original selection unchanged.
export function rotationSelection(model, entries, fallback, {
  enabled=false, locked=false, studio=false, elapsedMs=0,
}={}){
  const unchanged={selection:fallback,nextInMs:null};
  if(!enabled||locked||studio||!fallback||
    !["default","screen","device","format"].includes(fallback.source)||
    !Number.isSafeInteger(elapsedMs)||elapsedMs<0)return unchanged;
  const rows=rotationEntries(model,entries);
  if(new Set(rows.map(row=>row.boardId)).size<2)return unchanged;
  const cycle=rows.reduce((sum,row)=>sum+row.durationMs,0);
  let offset=elapsedMs%cycle;
  for(const row of rows){
    if(offset<row.durationMs)return {
      selection:{profile:row.profile,boardId:row.boardId,source:"rotation"},
      nextInMs:row.durationMs-offset,
    };
    offset-=row.durationMs;
  }
  return unchanged;
}
