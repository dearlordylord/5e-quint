# Full Rust regression after the fifth-model repair

All 53 Rust Quint-to-Runtime replays pass on exact `3be48e97026a238354890e0de29fb355a39c3d24`, tree `9a912220afafe93b2064ebfdfce61892e3bfe47f`. Full Runtime types passed first. The checkout is clean before and after. [Metadata](metadata.txt) records Linux aarch64, Node 24.20.0, pnpm 10.29.3 and Quint 0.35.1. Execution used ordinary local resource locks in the Mac-hosted container.

| Phase                              | Passed Runtime replays | Measurement                                                   |
| ---------------------------------- | ---------------------: | ------------------------------------------------------------- |
| Historical                         |                     39 | 39 reach rows; repeated action labels omitted within each row |
| Current Tactical and Touch         |                      9 | 95 fixed transitions                                          |
| Ordinary Move and movement returns |                      5 | 116 fixed transitions: 17, 24, 27, 25, 23                     |

All three phase result files report exit 0. All 53 reach rows are present, and all 14 fixed current/new walks reach End Turn. Historical 502 labels are not the transition count; do not add them to 95 or 116. The focused fifth positive is included here, not another scenario to add to 53. The separate producer-only negative remains in [its receipt](../../admitted-step-boundary/fifth-model-closure/README.md).

[The runner](run-locked.sh) changes the original final runner only by placing receipts under ignored `.audit/1349-final-3be-mbt`. Historical 39, current nine and new five commands, drivers, seed 1349, Rust backend, one trace and one sample are unchanged. Each phase takes the normal MBT lock. The movement phase waited for another task's existing regeneration; that waiting time is not execution time or failure. No budgets or timeouts were raised. [Full dispatch](dispatch.log) and the three logs, reach files and exit files are retained. MCP and two byte-stable regenerations remain separate.
