# Fresh master: production refusal changes and formal replay

This replay checks the integrated formal model against incoming production master, rather than extending the earlier frozen-production result. Production revision `5524a54343aa8fbf5b0878f1c3b0d4c90d67baaf` includes [PR #1755](https://github.com/dearlordylord/5e-quint/pull/1755), which changes precise production refusals. Those runtime changes are inherited; this publication changes no production source. The [dying-end report](2026-12-29-dying-end-recheck.md) remains an accurate receipt for its original production revision `45e71b9e65`.

The incoming master interrupted the planned fast-forward push. Only this run's six A2 commits were rebased; all 19 reviewed file contents remained byte-identical. The integrated result was fast-forward pushed as `9957c61112869331eeb7326c44d7cb866e59c7e1`, the formal revision used here. No force push or foreign-commit rewrite was used.

An isolated fresh-source checkout installed the frozen workspace dependencies with pnpm offline, frozen lockfile and ignored scripts (54.1 seconds), preserving correct workspace links. Its production engine SHA-256 is `634bf199a7341187bcf20f1348953b8209a088064b2142a991f91236cc5b23f1`. The production checkout is clean. Formal native SHA-256 remains `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`.

Normal Lean/native/port checks pass. The complete replay gives:

| Collection | Files | Actual agreement | Recorded difference | New difference | Skip | Infrastructure failure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cases | 348 | 301 | 46 | 0 | 1 | 0 |
| found | 36 | 11 | 25 | 0 | 0 | 0 |
| Total | 384 | 312 | 71 | 0 | 1 | 0 |

All 384 prior rows are identical after excluding only the production revision field, which changes from `45e71b9e65` to `5524a54343`. The existing unsupported interleaved-attack case remains skipped. F79 remains the sole stale expectation and makes found exit 1; stopped fault qualification was not retried. These numbers count requested files, not distinct defects or finished battles. No new production defect is confirmed. This check removes zero saved expectations and zero classifier predicates. Cumulative prior removals remain ten saved expectations and eleven patterns; all 98 remaining patterns are unchanged.

Phantasmal Killer again passes six complete-profile opening and whole-history comparisons, 28 wrong-frontier refusal/full-state/retry controls, three old-native positives and three old-native scheduler counterexamples. Its additional actual discarded old-native Duel witness and unchanged legacy saved fixture remain separate. The lawful prelude spends the caster's Reaction; available-Reaction and Cutting Words damage paths are not qualified. Native death-save counters are not public. The scheduler's well-formed-state and quiet-end proof premises, and original fuel/turn/stack/no-end bounds, remain unchanged.

Heroism again passes six primary pairs, five refusal/retry controls, four old-native positives and one actual old-native fault witness. Its two separate frontier diagnostics receive zero primary agreement credit. Prior retirement, Dodge, Crawling, party, selected-response, Rebuke, Horde, input/accounting and comparison controls pass. All 114 curated native scenarios and the 16-row, one-primitive Quint roll-mode check pass; neither replaces production MBT. The Restrained diagnostic remains BLOCKED/exit 1, retaining its known wrong first-save mode and three intended Counterspell histories blocked by [#1240](https://github.com/dearlordylord/5e-quint/issues/1240). Missing Reaction paths receive no agreement credit.

Repeated seeds 1–3 admit three first openings and reach three horizons after 32 command groups, with zero winners, findings or infrastructure failures. Three actual adopted histories agree through 51 accepted inputs and 54 rows per engine. These repeated seeds are not an independent discovery sample or terminal battles. The historical 100-seed sample was not rerun.

The [Stable probe](2026-12-29-stable-probe.md) measures a remaining formal blocker. Three actual successful Death Saves establish Stable before Heroism is cast and paid. The complete opening and first 17 inputs agree; input 18 grants Temporary HP 0→3 only in production, while native retains 0. The willing-target fact is supplied through the documented contract; unconsciousness is not consent. The same distinct 18-input history ran twice on historical production `45e71b9e65` and once on fresh production `5524a54343`/engine `634bf199a7`, always against native `cfc406afc4`. Fresh confirmation freezes 938 inputs unchanged and independently passes direct raw review at `/tmp/lean1229/independent-review/fresh-stable-probe-review.md` and `.json`. These are three executions of one history, not three bugs, terminal battles or a repaired Stable capability. The JSON retains the exact external fresh receipt and its hashes.

All 41 recorded steps complete; only the expected Restrained diagnostic and retained-stale found collection exit 1. The guarded campaign exits 0. This fresh run has zero setup or report-helper failures; earlier A2 acquisition/assembly incidents are historical, not rerun here. Installation is not battle play. Fixtures and production engine remain unchanged before/after execution.

The [JSON receipt](2026-12-29-fresh-master.json) and [per-file ledger](2026-12-29-fresh-master.ndjson) retain revisions, commands, arguments, raw receipts, freezes and 1,148 artifact hashes, including setup/install/launch evidence. Cached `.lake` dependencies are excluded; the actual F82 fault binary is included. Hashes count files, not battles. Raw evidence is `/tmp/lean1229/fresh-master-recheck`; `setup.sh`, `launch.sh`, `run.sh`, `verify-adopted.mjs` and per-step `.argv` files retain the executed procedure. The successful outer guard is:

```bash
cd /tmp/lean1229/oracle-alias-worktree
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/fresh-master-recheck/run.sh
```

The next bounded architecture target is taking a quiet Stable turn without granting a voluntary command or another Death Save, while preserving bounded traversal and existing terminal/end precedence. No Stable/full-start-order repair, MCP readiness, full-battle qualification or replacement of Quint MBT is claimed. Incoming production runtime changes are inherited; this publication changes no model, production, Quint or workflow source.
