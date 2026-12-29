# Replay after six reached retirements

At formal revision `3d514ffab30036f2610f305a755898ba3c005346`, all 382 saved files replay against frozen production `45e71b9e65b80655e34725479f20d581596dd6d5`. Production code is unchanged. [The per-case ledger](2026-12-29-qualified.ndjson) records actual outcomes separately from saved expectations; [the receipt](2026-12-29-qualified.json) records source and executable hashes, exits and metadata changes.

| Collection | Files | Agree | Recorded difference | New signature | Skip | Infrastructure failure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cases | 346 | 299 | 46 | 0 | 1 | 0 |
| fuzz/found | 36 | 8 | 28 | 0 | 0 | 0 |
| Total | 382 | 307 | 74 | 0 | 1 | 0 |

These are file outcomes, not counts of distinct defects or completed battles. All actual classifications match the [repaired inventory](2026-12-29-repaired.md). Exactly six metadata rows change after retiring F43, F109, F82, F86, F30 and F35; the other 376 rows are identical. Each retirement has a permanent reached regression and old-fault control, described in [the qualification report](2026-12-29-retirements.md). This batch removes six saved expectations and four classifier patterns. The earlier F80 retirement removed one expectation and one pattern separately. There are now 104 classifier patterns, down from 109 initially; neither number counts distinct production bugs.

F79-leave-reach is the only remaining stale saved expectation. The found replay exits 1 for that stale historical text; it reports no new signature or infrastructure failure. Its exception remains because the fault qualification was stopped by automatic review. The cases replay exits 0. The one skip remains the adapter's fresh Attack selection while Extra Attack is owed.

The coherent run explicitly builds `oracle-lean` and `oracle-primitives`, then passes all six permanent retirement runners, seven dice-input methods with 21 actual paired traces, fourteen automatic-input methods, resource-observation and comparator controls, and the bounded Concentration native-winner check. That last history completes at native input 20 with the foe dying at 0 HP, 21 observation rows in each engine and zero post-winner commands. TS still reports its existing command frontier; this is one native winner, without a claim of two engines reporting a finished battle.

Fresh fuzz seeds 1–3 admit three histories and adopt 32 command groups. All three stop at command horizons; none reaches a native winner. Two histories agree throughout, and one reaches existing F74. There are no failed openings, stalls, timeouts, mutual refusals or histories with a new signature. The two F74 finding records in the raw history are not two new defects. These are fresh histories after the resource-observation repair, not equivalent replays of the older seed-3 roster.

## Commands and retained evidence

The exact guarded invocation was run from `/tmp/lean1229/oracle-alias-worktree`:

```sh
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/qualified-replay/run.sh
```

That script records each exact argv in `/tmp/lean1229/qualified-replay/*.argv`, exits in `steps.tsv`, logs alongside them, and actual TS/native rows, sheets and manifests in `cases/` and `found/`. The native build is explicitly `lake build oracle-lean oracle-primitives`; the ordinary battle gate alone does not build those executables. Production bundle SHA-256 is `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`; native SHA-256 is `f2a84b248a6ad6df5bac3df972626fbc81ecb2b7c9c7afda2d41caa638c6496a`. The same fixture paths are selected and hashed before/after, with identical hashes. Native and production bundle hashes also remain identical before/after.

Two earlier attempts are retained as setup failures, without battle credit. `/tmp/lean1229/post-parser-retirements` ran stale native code because the battle gate did not rebuild the oracle. `/tmp/lean1229/post-parser-retirements-built` rebuilt correctly but stopped on an obsolete mandatory `known` deletion in a test helper. The helper was repaired, independently reviewed and checked before the coherent run above. Neither failure is a production defect.

No new production defect is confirmed. Existing Concentration replacement [#1454](https://github.com/dearlordylord/5e-quint/issues/1454), converted-miss Reaction timing [#1453](https://github.com/dearlordylord/5e-quint/issues/1453), breath Concentration [#1427](https://github.com/dearlordylord/5e-quint/issues/1427), and the superfluous lethal-damage save in [#507 item 7](https://github.com/dearlordylord/5e-quint/issues/507) remain separate. Hunter routing and generator opening provenance are the next bounded formal tasks. The default Hunter pool remains excluded. These checks do not establish general rule completeness, MCP readiness or Quint MBT coverage; that bridge is unchanged.
