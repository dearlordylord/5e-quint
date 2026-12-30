# Single-source Core qualification on 5155

Frozen source is `5155aac409cfbcef955189422829d5b5f22e28ce`, tree `bde12040ebe221c30839cc9e28a5b439d5cc711a`, on `1349-core-nonhit-scoped-move`. It combines EA with the independently reviewed MCP test strengthening and has exactly the b1ba tree. Surface Creation and the later sight experiment remain separate.

The [actual Rust bridge](mbt/README.md) passes all 54 trace/replay cases on this source, with initialization and 16 transitions in the scoped non-hit case. Independent receipt review confirms final identity, clean state and the 6,739 selected source-file hashes under the MBT lock. This repairs the automatic finish-guard gap in the earlier 0326 checkpoint.

All lanes below ran on this one source. Every recorded guard shows the same SHA and tree with a clean checkout before and after.

| Work             | Observed result                                                                                                                              | Receipts                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Public MCP       | Typecheck with continuation codec, then 44 cases in ten files: no failure, no pending case.                                                  | [mcp](mcp/)                       |
| Regeneration     | Two full runs of all fourteen writers exit 0. The inventories of every tracked file are identical before the first run and after the second. | [regeneration](regeneration/)     |
| Runtime          | Full typecheck and 477 cases in 30 files pass, eleven of them the scoped Move cases.                                                         | [runtime](runtime/)               |
| Quality          | Complexity stays at the exact baseline (447 violations in 198 files). Circular dependencies, test-table facts and authored-ID dispatch pass. | [runtime/finish](runtime/finish/) |
| Fixture commands | All nine exit 0. After the leading lock lines are removed, all nine outputs equal the 0eb outputs byte for byte.                             | [series](series/)                 |

The first Runtime job stopped at its `manifest` step (exit 1), which left quality and fixtures unrun. Its list expected `through direct Ray`; Vitest prints the table value in quotes, `through 'direct Ray'`. No game behavior was involved. The finishing job corrected only those four names, reread the unchanged Vitest report after checking the archive's own checksums, and required the same tracked-file inventory as the first job. Types and tests were not repeated.

Exit 0 of the fixture commands includes the known open Spark failure: after a restore and a renamed author label the target has 14 HP instead of 18.

## What this source does not establish

[An Opportunity Attack makes the selected Move silently use the native writer](../../admitted-step-boundary/scoped-non-hit/opportunity-attack-fallback/README.md) on this exact source. Every check in the table passes with that defect present, because every selected-Move scene has an empty list of provoked attacks. The table therefore qualifies the listed scenes. It does not qualify the claim that a selected callee is never bypassed.

This checkpoint adds zero mechanic sets and zero shared depth over 0eb. It does not authorize production switching, family migration, public acquisition or mixed collection mechanics. Production stays native.

The full server archives are too large to commit. [archives.sha256](archives.sha256) lists their digests; verified copies are in the coordinator's local evidence folder, outside this repository.
