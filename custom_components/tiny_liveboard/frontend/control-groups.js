// Client-side preview only; server must authorize every individual switch.
export function planGroupSwitch(memberIds, boardId, devices) {
  const rows = new Map();
  for (const row of Array.isArray(devices) ? devices : []) {
    if (row && typeof row.device === 'string' && row.device) {
      rows.set(row.device, rows.has(row.device) ? null : row);
    }
  }
  const targets = [];
  const blocked = [];
  const seen = new Set();
  for (const device of Array.isArray(memberIds) ? memberIds : []) {
    if (typeof device !== 'string' || !device || seen.has(device)) continue;
    seen.add(device);
    const row = rows.get(device);
    let reason;
    if (!row) reason = 'unknown_device';
    else if (row.online !== true) reason = 'offline';
    else if (row.locked !== false) reason = 'locked_or_unknown';
    else if (typeof boardId !== 'string' || !boardId || !Array.isArray(row.allowedBoardIds) || !row.allowedBoardIds.includes(boardId)) reason = 'board_not_allowed';
    else if (typeof row.profile !== 'string' || row.profile.length > 64) reason = 'unknown_profile';
    if (reason) blocked.push({device, reason});
    else targets.push({device, board: boardId, expected_profile: row.profile});
  }
  return {targets, blocked};
}

/** Local draft only. Names are unique case-insensitively; members must be known. */
export function createGroupDraft(saved, knownDeviceIds) {
  const known = new Set(knownDeviceIds);
  let groups = (Array.isArray(saved) ? saved : []).map(g => ({id:g.id,name:g.name,members:[...g.members]}));
  function validate(group) {
    const errors = [];
    if (!group || typeof group.id !== 'string' || !group.id.trim()) errors.push('invalid_id');
    if (!group || typeof group.name !== 'string' || !group.name.trim()) errors.push('empty_name');
    else if (groups.some(g => g.id !== group.id && g.name.trim().toLowerCase() === group.name.trim().toLowerCase())) errors.push('duplicate_name');
    const members = group && group.members;
    if (!Array.isArray(members) || !members.length) errors.push('empty_members');
    else {
      if (new Set(members).size !== members.length) errors.push('duplicate_member');
      if (members.some(id => !known.has(id))) errors.push('unknown_member');
    }
    return errors;
  }
  return {
    snapshot: () => groups.map(g => ({...g,members:[...g.members]})),
    validate,
    save(group) {
      const errors = validate(group);
      if (errors.length) return {ok:false,errors};
      const next = {id:group.id,name:group.name.trim(),members:[...group.members]};
      groups = groups.filter(g => g.id !== next.id).concat(next);
      return {ok:true};
    },
    remove(id) { groups = groups.filter(g => g.id !== id); }
  };
}

/** Compose results without sending commands or inferring success from a snapshot. */
export function groupSwitchResults(plan, receipts) {
  return [
    ...plan.blocked.map(row => ({...row,status:'blocked'})),
    ...plan.targets.map(target => {
      const receipt = receipts.find(r => r.device === target.device);
      const status = receipt && ['requested','applied','timeout','rejected'].includes(receipt.status) ? receipt.status : 'pending';
      return {device:target.device,status,request_id:receipt && receipt.request_id};
    })
  ];
}
