# Dodge at Speed 0: combined replay

Dodge now loses both benefits at Speed 0. Actual Grappled and Restrained histories reach this rule; Restrained's own attack Advantage and Dexterity-save Disadvantage remain. Spending all movement still leaves Dodge benefits available. SRD `.references/srd-5.2.1/rules-glossary.md:756`: “You lose these benefits if you have the Incapacitated condition or if your Speed is 0.” Effect membership and independent condition contributions are preserved. No new duration or sight ruling is claimed.

Formal `1e284d4a5a33c635dd9c1e351b2538e32a4b775c`; frozen production `45e71b9e65b80655e34725479f20d581596dd6d5`. Normal Lean/native/port checks pass. Native SHA-256 `d3d4e1340299d107d00fae7a02467ff73eb2c2532e3cc344ed8f0b0795060443` matches the independently reviewed model build. Production bundle remains `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`.

| Collection | Files | Actual agreement | Recorded difference | New difference | Skip | Infrastructure failure |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| cases | 347 | 300 | 46 | 0 | 1 | 0 |
| found | 36 | 10 | 26 | 0 | 0 | 0 |
| Total | 383 | 310 | 72 | 0 | 1 | 0 |

The [ledger](2026-12-29-dodge-recheck.ndjson) changes only F88 from the [previous 383-file replay](2026-12-29-movement-team.md); 382 rows are identical and no battle inputs change. These are file classifications, not distinct bugs or completed battles. The existing interleaved-attack case remains skipped. F79 is the sole stale expectation: actual agreement, retained metadata and found-command exit 1. No F79 fault work was retried.

The permanent Dodge runner passes after retirement: nine paired histories/openings, eight refusal/retry histories, four old-native positive agreements and three actual old-native counterexamples, one per historical pattern. All three old signatures now match no suppression. SDK wrong-roll refusals occur in the adapter before transaction submission and preserve full state/session/pending; they do not prove direct reducer rejection. Native refusals preserve its full public state. These are eight paired histories, not sixteen. See [qualification](2026-12-29-dodge-speed-zero.md).

The combined freeze has 835 unique input paths versus 836 standalone: the model/test OracleRun paths coincide in the combined checkout. Both freezes are unchanged; no source role is omitted. Three patterns and one saved expectation were removed. Cumulative totals are nine expectations and ten patterns retired, leaving 99 patterns, not counts of distinct defects. The [historical audit](2026-12-29-suppression-evidence.md) remains a dated 102-pattern snapshot: 20 witnessed, 18 first-match, two masked and 82 unobserved in that corpus. Unobserved does not mean obsolete or globally untested.

All prior focused checks pass, including previous retirement runners, Crawling, party loaders, selected responses, actual Rebuke facts/timing, Horde refusal/retry checks, input contracts and comparison controls. Horde retains its expected unfinished DIFF. Crawling/party use old native b501; Dodge uses d4fa. All 114 native scenarios pass. Quint roll-mode matches 16 rows, one primitive, zero differences/skips. These checks are separate from production MBT; its bridge remains unchanged.

The expected Restrained diagnostic remains BLOCKED/exit 1: two completed Faerie Fire casts plus one Dodge control, two preservation agreements, one known F78 wrong first-save mode and three Counterspell intentions blocked by [#1240](https://github.com/dearlordylord/5e-quint/issues/1240). Supplied saves fail in both engines; missing Reaction paths are unqualified. [#1454 has the repro](https://github.com/dearlordylord/5e-quint/issues/1454#issuecomment-8182170643).

Repeated seeds 1–3 admit three first openings and reach three horizons after 32 command groups, with zero winners, trial findings, infrastructure failures or timeouts. All three actual adopted histories agree: 51 accepted input groups, 54 rows per engine. These repeat earlier seeds, not an independent discovery sample. The historical 100-seed sample is not relabelled with this native.

Of 39 recorded steps, only the expected Restrained diagnostic and retained-stale found collection exit 1; all others exit 0. Unlimited resources runs from the correct directory. No new setup failure receives battle credit. [JSON](2026-12-29-dodge-recheck.json) retains scripts, exits, freezes, source/integration revisions, witnesses and artifact hashes. Cached .lake dependencies are excluded, while the actual F82 fault executable is included. Raw evidence: `/tmp/lean1229/dodge-recheck`.

Production, Quint and workflows are unchanged; no new production defect is confirmed. Difficult Terrain, Dodge sight/F100 and complete stable/dying-turn scheduling remain outside this qualification. No MCP readiness or replacement of Quint MBT is claimed.
