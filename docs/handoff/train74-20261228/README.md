# Silence and free Hellish Rebuke — batch 74

Source `5b061f31d84eff06a496756ebf694807f7353eab`, over master `a74946fb910d7058e88980e58d0d4657b7beab44`. Composes #1723 and #1727 without removing landed Daylight, Phantasmal Force, Suggestion/charm or Death Ward behavior. Exact-head canonical CI is separate and pending at publication.

Silence is a bounded, table-reported area: the table reports creatures entirely inside it. The played routes show Deafened/Thunder immunity, rejection of Verbal casting and Shield, one-point Subtle Thunderwave inside, changed membership outside, and Dispel ending the occurrence. The regular and ChatGPT tools create the characters and play through end_battle. Free Infernal Tiefling Hellish Rebuke keeps its own once-per-rest source use, Reaction and spell level; it does not debit a slot. Both surfaces play the accepted free reaction and its consequences.

## Actual checks

- Root lint, one workspace typecheck and complexity passed. Complete gameplay files: runtime 13/288 cases, character metamagic 1/14, MCP Subtle dialogue 1/126, MCP played neighbors 9/121: 24 files/549 passed. Protocol contracts then passed strict 3 files/22 cases after independent review of four measured snapshots. Counts describe assertions, not 571 different capabilities.
- Silence source-off: 11 intended failures/15 passing controls, restored 26 passed. Free-Rebuke source-off: 1 intended failure/25 controls, restored 26 passed. Ordinary Dispel identity control stayed green. Original failures, restoration and source maps are retained.
- Two focused models replayed 32 sampled traces each, seed `0x7474`, Rust backend, maximum 20 steps. Both model cases passed; sampling is not exhaustive proof or native Lean agreement.
- All four report producers passed. Their registrations/obligations are static coverage, not additional executed gameplay. Two independent reviews accepted the exact 32 tracked report candidates.
- Public `pnpm regenerate`, all 14 stages: FIRST child0 in 257.502s; controller78 stopped for deliberate output review. Five exact schema/owner/collision artifacts received independent CODE/RULE acceptance and were committed normally. SECOND child/controller0 in 251.304s left all 11,407 source bodies and 34 report bodies byte-identical.
- After schema adoption, Oracle package types passed and its complete suite passed 14 files/111 cases, no skips. All source, Git/index, dependency and shared-input maps remained equal.
- Fresh native7.0.2 API emit: approved 483 files to 484, with 469 equal, 14 changed, one new and no removal. Both artifact reviewers accepted only the measured ledger update. Strict fresh confirmation on final source: public child0, cache MISS, all 484 physical declaration bodies equal, empty diff. The original candidate child1 remains the old-ledger mismatch.

## Reviews and retained failures

Independent non-author CODE/RULE reviews cover both sources, conflict resolutions, descriptor, snapshots, reports, canonical outputs and API. Root checked their exact hashes and independently verified physical input/output maps. See [artifact manifest](artifact-manifest.json) and [source manifest](source-manifest.json); gzip bodies are normalized text, and original versus published hashes are distinguished.

The first typecheck exposed a stale Phantasmal Force import of the moved suppression-membership helper; the exact import repair was reviewed before the passing run. Four old tool-context snapshots were measured and reviewed, then strict tests passed. The first report collection failed because its copied allowlist omitted the known plays-owed output; original producer successes and collector failure remain retained. The explicit single-output correction was followed by a successful collection. None of these failures was relabeled as a pass. A future retention helper is assigned to a later collector, not claimed used here.

## Limits

`profile-subset-supported`: no Silence Ritual/Glyph, native Bonus Action/Reaction Subtle, object membership, acoustic simulation or automatic geometry. Subtle Thunderwave was publicly played; new Subtle Daylight/Phantasmal Force combinations passed the prepared dialogue sweep, while their ordinary public plays passed separately. Their combined Subtle public plays are not claimed here. No whole metamagic/class-route coverage, whole #1473 closure or old-save migration. The table owns reported membership and distances. Existing failures elsewhere are not waived by this evidence.
