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
    else if (typeof row.profile !== 'string' || !row.profile) reason = 'unknown_profile';
    if (reason) blocked.push({device, reason});
    else targets.push({device, board: boardId, expected_profile: row.profile});
  }
  return {targets, blocked};
}
