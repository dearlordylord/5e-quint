# Dying-turn end effects: combined replay

Phantasmal Killer now requests its end-turn save after an already visited dying turn. The scheduler drains prior work, schedules the shared end-turn effects once, and waits for their answers before advancing. A natural 20 that revives the creature keeps its living turn. The [focused qualification](2026-12-29-phantasmal-dying.md) records the actual cast, downing, Death Save, failed/successful end saves and exact SRD citations.

Formal replay revision `38b9b99b53628eb8a029273a813eb71016fd75d3`; frozen production `45e71b9e65b80655e34725479f20d581596dd6d5`. Independently reviewed source `f39ac1ba5225213c5f757ea10939be6ef5ff9821` is integrated as `bac8cbbf72`; tests `82a001d2e26812792f1ae488f308225f16ae6d09` as `5a0450b705`. Normal Lean/native/port checks pass. Native SHA-256 `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061` matches the reviewed build. Production bundle remains `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`.

| Collection | Files | Actual agreement | Recorded difference | New difference | Skip | Infrastructure failure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cases | 348 | 301 | 46 | 0 | 1 | 0 |
| found | 36 | 11 | 25 | 0 | 0 | 0 |
| Total | 384 | 312 | 71 | 0 | 1 | 0 |

All 383 other rows from the [Heroism replay](2026-12-29-dying-effects-recheck.md) are identical. Only the unchanged Phantasmal Killer battle changes from a recorded difference to actual agreement. These count requested files, not distinct defects or completed battles. The existing interleaved-attack skip remains. F79 remains the sole stale expectation and makes found exit 1; its stopped fault qualification was not retried.

The permanent Phantasmal Killer runner passes six primary whole-history comparisons with six complete combat-profile opening agreements, 28 wrong-frontier refusal/full-state/retry controls, three old-native positive agreements and three old-native scheduler counterexamples. One additional actual old-native Duel witness retains the discarded trial that reached the fault. The unchanged legacy saved fixture also agrees; this is a separate regression, not another complete-profile admission. Failed/successful end saves, dying damage, living, ended-Concentration and revival controls remain distinct. The lawful Opportunity Attack/Cutting Words prelude spends the caster's Reaction before casting: only that already-spent-Reaction setting is qualified. SDK death-save counters are observed directly; native exposes life-state consequences, not exact counters.

The shared end constructor and one-shot timing retain the original fuel, turn, stack and no-end bounds. The scheduler proof uses an explicit well-formed-state premise. The direct dying-turn conclusion requires the stated quiet-end premise, including no pending legendary window; separate proofs cover waiting for real end questions. No bound is claimed without its premises. Terminal-winner precedence and Nat 20 revival remain covered; Stable scheduling and complete start ordering are outside this change.

Only the saved Phantasmal Killer historical `known` field is removed; its roster and inputs are unchanged. No classifier predicate is retired: all 98 remain, including general F85. Cumulative removals are ten saved expectations and eleven patterns, not counts of distinct bugs.

The earlier Heroism runner still passes six primary comparisons/openings, five refusal/retry controls, four old-native positives and one actual old-native fault witness. Its two separate Action/Reaction frontier diagnostics receive zero primary agreement credit. Prior retirement runners, Dodge, Crawling, party loading, selected responses, Rebuke facts/timing, Horde refusal/retry, input and comparison controls pass. All 114 native curated scenarios and the 16-row, one-primitive Quint roll-mode check pass. Neither is production MBT; that bridge remains unchanged.

The expected Restrained diagnostic remains BLOCKED/exit 1: two completed Faerie Fire casts plus one Dodge consequence, two preservation agreements, one known wrong first-save mode and three intended Counterspell histories blocked by [#1240](https://github.com/dearlordylord/5e-quint/issues/1240). [#1454](https://github.com/dearlordylord/5e-quint/issues/1454#issuecomment-8182170643) retains the production repro. Missing Reaction paths receive no agreement credit.

Repeated seeds 1–3 admit three first openings and reach three horizons after 32 command groups, with zero native winners, findings or infrastructure failures. All three actual adopted histories agree through 51 accepted inputs and 54 rows per engine. These are repeated executions, not an independent discovery sample or completed battles. The historical 100-seed sample was not rerun.

Of 41 recorded steps, only the expected Restrained diagnostic and retained-stale found collection exit 1; the other steps exit 0. The first queued wrapper (session 80784) used the wrong working directory and was canceled before the guarded command began: zero battle credit. The corrected owned-directory run (session 70675) exits 0. A publication helper then raised `KeyError oldFirstWrongFrontier` for an optional field on positive controls; preserving null corrected report assembly with zero engine executions and no raw-receipt changes. Both events remain in the JSON.

The [JSON receipt](2026-12-29-dying-end-recheck.json) and [per-file ledger](2026-12-29-dying-end-recheck.ndjson) retain exact scripts, arguments, exits, revisions, unchanged fixtures/engine, and 1,147 retained artifact hashes. Cached `.lake` dependencies are excluded; the actual F82 fault binary is included. Hashes count files, not battles. Raw evidence and scripts are `/tmp/lean1229/dying-end-recheck`, including `launch.sh`, `guarded.sh`, `run.sh` and `verify-adopted.mjs`. The guarded script runs from `/tmp/lean1229/oracle-alias-worktree`, using the frozen `DND_REPO` and `ORACLE_ENGINE` above; per-step `.argv` files retain the executed commands. The successful outer guard, retained verbatim in `launch.sh`, is:

```bash
cd /tmp/lean1229/oracle-alias-worktree
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/dying-end-recheck/guarded.sh
```

Production, Quint and workflows are unchanged. No new production defect is confirmed. Stable turns, full start-event ordering, available-Reaction Phantasmal Killer histories, Cutting Words damage translation, Difficult Terrain and Dodge sight remain unqualified. No MCP readiness, full-battle qualification or replacement of Quint MBT is claimed.
