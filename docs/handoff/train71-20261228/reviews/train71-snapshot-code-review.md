# Train71 bounded snapshot CODE review

ACCEPT the four dirty first-line corrections on composed source71. No production code, helper, test assertion, budget, schema or per-tool snapshot row is changed. Exact source head and all before/after/receipt hashes are in train71-snapshot-code-binding.json.

Read unchanged tool-context.ts and tool-context-metrics.ts, the complete four first-line diffs, actual default reporter stdout/stderr and Vitest JSON. The existing run exited1: three complete files, 22 cases, 18 passed and four failed. All four failures are the named tool-context snapshot mismatches; the JSON reports no unrelated case failure. The app catalog budget and complete advertised-contract checks passed in that recorded run. This review does not turn its failed cases into passes.

Independently reconstructed every corrected aggregate from its preserved per-tool rows: row count equals toolCount; summed per-tool definitionCount equals definitionCount; summed tool.totalBytes plus N−1 separators plus the 12-byte {"tools":[]} wrapper equals totalBytes; responseBytes adds the actual 34-byte wire envelope. The reconstructed rows exactly equal all four Received lines in actual stderr and the proposed snapshots:

| Snapshot             | Tools | Definitions | Result bytes | Wire response bytes |
| -------------------- | ----: | ----------: | -----------: | ------------------: |
| hosted regular       |    28 |          38 |       107933 |              107967 |
| hosted ChatGPT       |   154 |         168 |       277036 |              277070 |
| localProcess regular |    26 |          38 |       105515 |              105549 |
| localProcess ChatGPT |   152 |         168 |       274888 |              274922 |

These are advertisement counts and serialized UTF-8 sizes, not behavior checks. The additional report tool and instruction text were already present in the composed per-tool rows; only their stale aggregate headers are corrected. Every per-tool name/metric/hash row remains byte-identical to HEAD. The dirty path list contains exactly these four snapshots; no wholesale snapshot refresh or relaxed comparison was used.

Source-only delta approval. No tests, compiler, remote work or product edits were performed by this reviewer, and no rerun PASS or whole capability readiness is claimed.
