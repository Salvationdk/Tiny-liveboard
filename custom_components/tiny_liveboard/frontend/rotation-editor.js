// Isolated Studio draft. No persistence or mutation of the saved configuration.
export function createRotationDraft(saved, allowedIds) {
  const allowed = new Set(allowedIds);
  let enabled = saved?.enabled === true;
  let entries = Array.isArray(saved?.entries) ? saved.entries.map(e => ({boardId:e?.boardId,seconds:e?.seconds})) : [];
  const snapshot = () => ({enabled,entries:entries.map(e=>({...e}))});
  const validIndex = i => Number.isInteger(i) && i>=0 && i<entries.length;
  return {
    snapshot,
    setEnabled(value){enabled=value===true;},
    add(boardId,seconds=10){if(!allowed.has(boardId))return false;entries.push({boardId,seconds});return true;},
    remove(i){if(!validIndex(i))return false;entries.splice(i,1);return true;},
    move(i,to){if(!validIndex(i)||!validIndex(to))return false;entries.splice(to,0,entries.splice(i,1)[0]);return true;},
    edit(i,boardId,seconds){if(!validIndex(i)||!allowed.has(boardId))return false;entries[i]={boardId,seconds};return true;},
    validate(){
      const errors=[];
      entries.forEach((e,i)=>{if(!allowed.has(e.boardId))errors.push({index:i,code:'board'});if(!Number.isInteger(e.seconds)||e.seconds<5||e.seconds>3600)errors.push({index:i,code:'seconds'});});
      if(enabled&&new Set(entries.map(e=>e.boardId).filter(id=>allowed.has(id))).size<2)errors.push({index:null,code:'minimum'});
      return errors;
    }
  };
}
