# HASwitch – service contract and acceptance

Runtime registration is implemented as response-only actions. `tiny_liveboard.switch_board` requires `device`, `board_id` and `expected_profile`. Pass the returned `request_id` to `tiny_liveboard.switch_status` as the original requester. A request returns `requested`; only the current screen can acknowledge `applied`. No arbitrary entity or service execution. Group fan-out is separate.

The actual Home Assistant call context must resolve to an active administrator. Anonymous, missing, or inactive contexts are denied. Board access is additionally checked for the target screen. Offline targets and active Live Remote sessions are rejected. The request does not save a permanent assignment.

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
| H09 | Anonymous automation context | Denied unless trusted policy explicitly implemented |
| H10 | Two concurrent requests | Serialized; stale precondition rejected |
| H11 | Target disconnects during request | No false success |
| H12 | Other screen and rotation configuration | Unchanged |
| H13 | Reconnect after rejected request | No replay |
| H14 | HA restart/unload | No duplicate action registration |
| H15 | Existing client switch and Studio | Regression-free |
| H16 | Actual HA automation with authorized context | Confirm result on physical screen |

The adapter, remote switch and reconnect are covered by local automated tests (see [18a](operational-recovery.md)). This does not mark the matrix complete on real Home Assistant or physical Android 9 / WebView 96.
