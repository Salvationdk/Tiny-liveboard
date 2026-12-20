# HASwitch – service contract and acceptance

Runtime registration is response-only. See [the group automation guide](../docs/group-automation.md) for action names and opt-in instructions. A requested switch is not an applied switch; only the currently registered panel can acknowledge application. No service writes a permanent assignment or replays work after a reconnect.

Direct switching, previews, grant issuance and status require Home Assistant to identify an active administrator. An ordinary automation usually has no user ID. It can only use the dedicated credential action, with an explicit grant limited to a fixed group revision and one LiveBoard. The saved grant's administrator and the screen owner's authorization are rechecked. Anonymous context by itself is never enough.


## Acceptance matrix

| ID | Scenario | Expected |
|---|---|---|
| H01 | Authorized owner, online target, visible board | One confirmed switch |
| H02 | Different non-admin owner | Denied, no mutation |
| H03 | Admin targets board hidden from screen owner | Denied |
| H04 | Missing or inactive owner | Denied |
| H05 | Active Live Remote session | Conflict, edit preserved |
| H06 | Offline or unknown screen | Explicit failure, no queued replay |
| H07 | Deleted board | Explicit failure |
| H08 | Stale expected profile | Conflict |
| H09 | Anonymous automation context | Denied without a valid explicit credential for this group and board |
| H10 | Two concurrent requests | Serialized; stale precondition rejected |
| H11 | Target disconnects during request | No false success |
| H12 | Other screen and rotation configuration | Unchanged |
| H13 | Reconnect after rejected request | No replay |
| H14 | HA restart/unload | No duplicate action registration |
| H15 | Existing client switch and Studio | Regression-free |
| H16 | Actual native HA automation with a preauthorized scoped credential | Confirm result on physical screen |

The adapter, remote switch and reconnect are covered by local automated tests (see [18a](operational-recovery.md)). This does not mark the matrix complete on real Home Assistant or physical Android 9 / WebView 96.
