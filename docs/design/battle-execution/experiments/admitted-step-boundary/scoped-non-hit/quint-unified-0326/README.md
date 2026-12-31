# Core Quint replay checkpoint on 0326

This archive preserves the bounded Core MBT run on clean detached source `0326f3a8a1623f0681ee8d0e7e101f220b37bd9b`, tree `97de66b57db43810e95b7b0097285762ce4e71a3`. All five phases used the same source, Rust, Node `v24.22.3`, pnpm `10.29.3`, Quint `0.35.1`, Vitest `4.1.11`, seed 1349, one sample and one trace per case. The normal MBT lock was acquired on the execution host.

## What the 54 rows count

| Phase                | Passing trace/replay rows |
| -------------------- | ------------------------: |
| Historical movement  |                         1 |
| Historical remainder |                        38 |
| Current              |                         9 |
| Movement             |                         5 |
| Scoped non-hit Move  |                         1 |
| **Total**            |                    **54** |

These rows are passed trace/replay cases, not all possible behavior. The 54 are the prior 53 cases plus one scoped non-hit case reaching initialization and all 16 semantic actions. That added case does not increase the distinct interaction-set or depth counts. Its reach receipt is `phases/scoped-nonhit.reach.jsonl`; per-phase receipts are in `phases/*.reach.jsonl` and the row counts are in `phases/exits.tsv`.

The expanded Vitest reports preserve their original bytes with `.json.txt` names: [historical movement](phases/historical-movement.vitest.json.txt), [historical remainder](phases/historical-rest.vitest.json.txt), [current](phases/current.vitest.json.txt), [movement](phases/movement.vitest.json.txt), and [scoped non-hit](phases/scoped-nonhit.vitest.json.txt). The raw archive retains the original `.json` paths.

The new case applies the first crossing's four damage while ordinary HP loss is zero, consumes Temporary HP, and offers Ready. It checks duplicate-answer refusal after restore; declining leaves Ray held. A fresh crossing takes four ordinary HP, selected Core Ray resolves, and a real End Turn makes the Druid current. These are Core MBT results for this commit. They do not qualify MCP or the full product.

## Archive and postflight limit

All five Vitest phases exited 0. The original compressed archive retains every raw result, including full trace JSON, and its internal SHA256SUMS were verified. Readable logs, commands, phase exits, Vitest summaries and raw reach JSONL are expanded under `phases/`; the larger trace JSON files remain only in the archive.

After the final passing phase, the dispatcher's EXIT trap referenced a function-local durable path after that function returned and printed unbound-variable diagnostics. The automatic after-state and result files were therefore absent. The client and dispatch exits were still 0, and phase exits, Vitest reports, reach logs and validated case counts had already been written. A separate read-only postflight later recorded the same commit and tree with clean status and empty working and staged diffs. That later observation does not replace an atomic postflight guard. No test redispatch was made.

The independent review allows this bounded 54-case checkpoint and repeated no tests. It confirms the trap defect and the separate postflight limit. This result is not an MCP or full qualification.

`raw/executed-remote-bd51094b.sh` is the executed remote runner (SHA-256 `bd51094b5f8b71f99c0c4213563473ba295e29cc92818a282fa4d13ae15b85b2`). The original plan and independent review are preserved alongside the exact local runner and receipts. The executed script is retained as run; later proposed scripts are not substituted. `SHA256SUMS` covers every other file in this folder.

Raw plan and receipt retain original bytes as `raw/next-mbt-plan.md.txt` and `raw/receipt.md.txt`, excluding them from Markdown reformatting.
