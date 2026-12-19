// Single-screen Studio control; server remains the authority.
export function switchBlock(row, boardId) {
  if (!row || typeof row.device !== "string" || !row.device || row.online !== true) return "offline";
  if (row.locked !== false) return "busy";
  if (typeof row.profile !== "string") return "conflict";
  if (typeof boardId !== "string" || !boardId || !Array.isArray(row.allowedBoardIds) || !row.allowedBoardIds.includes(boardId)) return "unauthorized";
  return null;
}
export function createControlActions(callWS) {
  let pending = null, busy = false, refreshRequired = false;
  return {
    async snapshot() {
      const rows = await callWS({type:"tiny_liveboard/control_snapshot"});
      if (!Array.isArray(rows)) throw new Error("invalid_snapshot");
      refreshRequired = false;
      return rows;
    },
    async request(row, boardId) {
      if (busy || pending) throw new Error("busy");
      if (refreshRequired) throw new Error("refresh_required");
      const error = switchBlock(row, boardId);
      if (error) throw new Error(error);
      busy = true;
      try {
        const result = await callWS({type:"tiny_liveboard/control_switch",device:row.device,board_id:boardId,expected_profile:row.profile});
        if (!result || result.status !== "requested" || typeof result.request_id !== "string" || !result.request_id.trim() || result.device !== row.device) throw new Error("invalid_response");
        pending = {id:result.request_id, device:row.device};
        return {status:"requested",request_id:pending.id};
      } catch (error) {
        refreshRequired = true;
        throw error;
      } finally { busy = false; }
    },
    abandon() { pending = null; refreshRequired = true; },
    async status() {
      if (busy || !pending) throw new Error("no_pending_request");
      busy = true;
      const {id,device} = pending;
      try {
        const result = await callWS({type:"tiny_liveboard/control_status",request_id:id});
        if (result?.request_id !== id || result.device !== device ||
            !["requested","applied","timeout"].includes(result.status)) throw new Error("invalid_response");
        if (result.status !== "requested") {
          pending = null;
          refreshRequired = true;
        }
        return {status:result.status,request_id:id};
      } finally { busy = false; }
    }
  };
}
export function controlStatusText(status) {
  return ({requested:"Sendt – afventer skærmen",applied:"Skift bekræftet",timeout:"Skift ikke bekræftet"})[status] || "Ukendt status";
}
