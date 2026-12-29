# Core Quint replay checkpoint for 0326f3a8a1

Commit `0326f3a8a1623f0681ee8d0e7e101f220b37bd9b`, tree
`97de66b57db43810e95b7b0097285762ce4e71a3`. The separate detached checkout
`/tmp/1349-core-quint-0326` was clean. The 12 driver files, edited model suite,
shared MBT runner and lock wrapper had no diff from b2ac. Battle Runtime had
no diff from reviewed generated source 0dc. A backup alias was recorded as
`research/1349-core-quint-0326`. The tests below ran on 0326 only.

All five Vitest phases exited 0 with strict Rust, Node 24.22.3, pnpm 10.29.3,
Quint 0.35.1, Vitest 4.1.11, seed 1349, one sample and one trace per case.
The run waited on and acquired the normal MBT lock inside the execution host.

| Phase                | Native reach rows and passed cases |
| -------------------- | ---------------------------------: |
| Historical movement  |                                  1 |
| Historical remainder |                                 38 |
| Current              |                                  9 |
| Movement             |                                  5 |
| Scoped non-hit Move  |                                  1 |
| Total                |                                 54 |

The scoped case reached init plus all 16 semantic actions in order. At 4
damage and 0 ordinary HP loss, the first crossing consumed Temp HP and
continued to the Ready offer. Restored duplicate-answer refusal was checked
inside the Runtime adapter. Declining left Ray held. The fresh crossing
took 4 ordinary HP, selected Core Ray then resolved, and actual End Turn
made the Druid current. The 54 rows count passed trace/replay cases on this
source. This is Core MBT evidence for 0326. MCP and production qualification
require their own evidence.

## Receipt flaw and recovery

After the final passing case, the dispatcher's EXIT trap referenced the
function-local durable path after the function returned. The raw log
contains unbound-variable diagnostics. The automated after-state and
result files were therefore absent despite the client and dispatch exit 0.
Each phase's exit, JSON test report, reach log and validated case counts
had already been written. The dispatcher archived those files.

The original archive was retrieved and all entries passed SHA-256
verification. A separate read-only check then inspected the same remote
checkout. Its full commit/tree matched the before metadata, status was
clean, and both working and staged diffs were empty. That check is saved as
`readonly-postflight.txt` outside the original archive. The local detached
checkout also remained clean. No second test dispatch was made.

The archive SHA-256 is
`22557683673297225e3eec79635f2f2ea8d5bfb66c90fa32f750ae01ee677196`.
