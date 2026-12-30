# Heroism on a dying bearer: combined replay

Heroism now grants its automatic Temporary HP to a dying bearer at the bearer's start. HP remains 0 and the bearer remains dying. The narrow shared policy changes only forced, non-posthumous effects on dying bearers; ordinary Reaction and dead-target exclusions remain. The [qualification](2026-12-29-heroism-dying.md) retains exact SRD citations, actual casting/downing/Death Save, and proof limits.

Formal replay revision `931b52419f44bcc010a071c9b55ae30467fab971`; frozen production `45e71b9e65b80655e34725479f20d581596dd6d5`. Normal Lean/native/port checks pass. Native SHA-256 `4cea36c0af4329154017b62882e82e6405d98282b98a23cd657fc906ef7aa661` matches the independently reviewed model build. Production bundle remains `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`.

| Collection | Files | Actual agreement | Recorded difference | New difference | Skip | Infrastructure failure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cases | 348 | 301 | 46 | 0 | 1 | 0 |
| found | 36 | 10 | 26 | 0 | 0 | 0 |
| Total | 384 | 311 | 72 | 0 | 1 | 0 |

All 383 rows from the [Dodge replay](2026-12-29-dodge-recheck.md) are identical. Only the newly added Heroism case adds an agreement. These count requested files, not distinct defects or completed battles. The existing interleaved-attack skip remains. F79 remains the sole stale expectation; its retained metadata makes found exit 1. No F79 fault work was retried.

The permanent Heroism runner passes six primary paired histories/openings, five wrong-roll refusal/full-state/retry controls, four old-native positive agreements and one actual old-native counterexample. Living, no-Heroism, genuinely ended Concentration, Nat 20 revival and death controls are retained. The dead control carries Temporary HP 3; equal values alone cannot exclude equal regrant. The shared policy proof supplies the dead exclusion. Two separate Action/Reaction frontier negatives receive zero primary agreement credit: the Action probe has an expected comparator-stuck DIFF and the Reaction probe agrees. They establish pending-input discipline, not life-only exclusion or direct reducer rejection. The ordinary SDK/native canonical replay also agrees. Ten SDK executions comprise six primary histories, two frontier controls, one old-witness SDK replay and one ordinary canonical replay; they are not ten independent agreements.

One exact historical Heroism pattern is retired, leaving 98 patterns. No saved expectation is removed in this stage. Cumulative totals are eleven patterns and nine saved expectations removed, not eleven distinct defects. The general F85 end-save pattern and saved Phantasmal Killer expectation remain unchanged. All 835 unique input paths and all selected fixtures remain unchanged during the run.

Prior retirement runners, nine Dodge histories and their refusal/old-native controls, Crawling, party loaders, selected responses, Rebuke facts/timing, Horde refusal/retry checks, input contracts and comparison controls pass. Horde retains its expected unfinished diagnostic. Old controls use the appropriate frozen natives: b501 for Crawling/party, d4fa for Dodge and d3d4 for Heroism. All 114 native scenarios and the 16-row, one-primitive Quint roll-mode check pass. These are separate from production MBT; its bridge remains unchanged.

The expected Restrained diagnostic remains BLOCKED/exit 1: two completed Faerie Fire casts plus one Dodge consequence, two preservation agreements, one known wrong first-save mode and three Counterspell intentions blocked by [#1240](https://github.com/dearlordylord/5e-quint/issues/1240). [#1454](https://github.com/dearlordylord/5e-quint/issues/1454#issuecomment-8182170643) contains the current repro. No missing Reaction path is qualified.

Repeated seeds 1–3 admit three first openings and reach three horizons after 32 command groups, with zero winners, trial findings, infrastructure failures or timeouts. All three actual adopted histories agree through 51 accepted inputs and 54 rows per engine. Repeating these seeds is not an independent discovery sample; the historical 100-seed report remains historical.

Of 40 recorded steps, only the expected Restrained diagnostic and retained-stale found collection exit 1; all others exit 0. No setup failure receives battle credit. The [JSON](2026-12-29-dying-effects-recheck.json) and [ledger](2026-12-29-dying-effects-recheck.ndjson) retain commands, exits, freezes, revisions and 1,139 retained artifact hashes. Cached .lake dependencies are excluded while the actual F82 fault binary is included; hashes count files, not battles. Raw evidence: `/tmp/lean1229/dying-effects-recheck`.

Production, Quint and workflows are unchanged. No new production defect is confirmed. Phantasmal Killer end-turn scheduling, Stable turns, full start-event ordering, Difficult Terrain and Dodge sight remain unqualified. No MCP readiness or replacement of Quint MBT is claimed.
