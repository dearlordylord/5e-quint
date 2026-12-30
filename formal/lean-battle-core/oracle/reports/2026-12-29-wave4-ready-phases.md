# Wave 4: Ready payments and phase resumption

Goal: an independent Ready payment law, a new #1716 neighbor, and checked Stable phase composition. Base `d1b8601eb318cf76fdcfac5313d5c71da0a7f952`. Production and the scheduler remain unchanged.

| Result | Evidence | Consequence |
| --- | --- | --- |
| [Ready resource law](../fuzz/ready-ledger.md) | Six real histories; seven preparations, two releases, two declined releases, one expiry, two supported Concentration losses | Declared allowances and accepted actor/spell/resource choices determine expectations. Release/expiry do not pay/refund a slot; own-turn Reaction refresh is checked. |
| [Spell resumption](../fuzz/readied-slot-resumption-report.md) | Five histories: four completed neighbors and one carried #1716 blocked anchor | Acid Splash permits Shield's first slot. Grease still offers it incorrectly: hit 20 pays Shield then blocks damage; hit 14 rejects Shield itself, preserves A's resources, then declining recovers. |
| [Stable phase relation](2026-12-29-stable-phase-relation.md) | Generic prefix/suffix composition, phase paths corresponding to public Lean run, real accepted answer without prefix replay | Retained work resumes; redispatch actually duplicates the prefix mark. Selected-slot entry remains isolated, not a scheduler repair. |

Ready's 45 accepted callbacks and 43 supplied inputs are different units; two inputs refuse and retry exactly. All three admitted Wizard rows must stay covered. Three interventions each reach one accepted transaction/hit: B expected 1/observed 0, B expected 1/observed 2, unrelated A expected 0/observed 1 while B remains correctly paid. Old accepted ledgers/basic bounds pass with only Ready's assertion disabled. The new law supplies this protection.

`accepted-ledgers.mjs` and `pnpm test:formal-engine-controls` now run the law and its real/unit controls, fingerprint inputs and retain raw receipts. Explicit scope is ordinary Wizard3, declared first-level slots and documented spell routes. Unsupported work excludes affected root/release owners; unrelated held Ready and prior findings remain checked. This qualifies committed payment/lifecycle, **not** #1716 reservation or admission legality.

The neighbor's 43 attempts include two refusals and 41 accepted external calls; 51 callbacks include automatic facts. B's Ready payment and A's slot use occur on different turns in the same round. Natural 9 + asked 5 = 14 hits AC 12 but misses Shield 17, moving Grease resumption into the Shield decision. A rolls back while B's earlier accepted release remains spent; decline then finishes Orb 6/Grease. Natural 15 + 5 = 20 preserves the later damage-refusal boundary. Neither proves two completed expenditures or an irrecoverable session.

A slot-free-root gate fault reaches four internal checks pinned to A/Acid Splash/resource-none and causes one failed resumption; its no-Shield negative reaches zero injected checks and completes. Four carried Wave 3 fixtures also requalify (three complete, one blocked); three reused faults now fail Ready's law at B/A/B. These are not new cases or defects.

Stable's manually dispatched selected slot reaches a real 1d4 question. Accepted 3 resumes through Lean step/answer/settle, retaining actor 0 HP 0/Temporary HP 3 and marks [82,81], then actor 1's next pending grant. Both frontiers are genuinely Ready. Actual 5 refuses, 3 retries; redispatch duplicates 81. Independent kernel checks pass. Old startFrames/nextTurn, finite quiet traversal, end-phase/terminal and global frame/turn/fuel integration remain open.

Integration exposed and fixed valid-decline lineage and unsupported-child exclusion errors. Forged lineage remains rejected; no suppression was added. Failed setup/admission/token observations and prior-source checks remain separate from final qualification. Independent source versions/commands/hashes are attributed in the checkpoint; changed Ready fixtures receive no raw-byte-equivalence claim.

Engine `65a8e9eb93` remains built at `8158f86cc8`, reused after input checks. Warm Lean validation targets Invariant only. No unchanged full controls, Lean gate/scenarios/collection, broad workspace suite or seeds were repeated. New histories are SDK-only; no native, paired agreement, MBT or MCP qualification. MBT and all old theorem statements remain intact. No production/workflow/BEDR change or new defect; #1716 is the existing issue owner.

Next: end-phase/terminal composition and finite selection under the public proof contracts before scheduler integration. Higher-level Ready slot pools are a separate measurable extension. Further small #1716 variants now have falling returns. No planner contacted.

Raw commands/hashes/attempts/reviews: `/tmp/lean-day29/wave4/{ready,resumption,proof}/` and its rules/evidence reviews. Checkpoint records actual publication, issue enrichment and landing audit. [Wave 3](2026-12-29-wave3-interruptions.md) retains its separate evidence.
