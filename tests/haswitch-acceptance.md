# HASwitch – proposed service contract (07e)

Draft, not a registered HA action. Confirm with 07d before exposing the action.

Proposed action: `tiny_liveboard.switch_board`, fields `device` (registered device ID), `board` (stable board ID), `expected_profile` (optional compare-and-switch precondition). No arbitrary entity or service execution. Group fan-out is a separate operation; do not silently treat an unknown device as a group.

Authorization: resolve the HA service call context on the server. An identified non-admin must not control another owner's screen. An automation without a user ID must use an explicitly defined trusted automation policy; absent that policy, deny. Always resolve the target owner and check current board access. Reject offline targets and active Live Remote sessions. Reuse 07d's decision model and existing confirmed switch path; no direct frontend mutation. Do not persist a manual assignment unless explicitly requested by a separate action.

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

All scenarios pending execution. Service metadata must not be exposed until runtime registration and authorization are implemented. Android 9 / WebView 96 and existing Studio remain unchanged.
