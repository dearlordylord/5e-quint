# Start-turn repair and public Stable boundary

Wave 6 starts at `89c8833be7`. Both production repair `36b60fdfe4` and added test `9c188caf14` are already ancestors. This wave independently checks their behavior; it does not claim their discovery or implementation.

## Production repair

The [reusable runtime pair](../start-turn-reaction.md) actually casts two Faithful Hounds and Readies Ray of Frost. One history accepts the first offered Reaction; its pair declines it. Both then answer the second Hound's independent start obligation. Existing tests already cover declined windows and several later obligations; accepted release adds reach beyond that matrix.

| Pinned revision | Same two histories |
| --- | --- |
| Repair parent `b0954f013b` | First bite deals 8 instead of the supplied 4 damage. The declined route also refuses the second Hound's damage answer after its second window. |
| Repair `36b60fdfe4` | Both pass, each Hound deals exactly 4. |
| Current base `89c8833be7` | Both pass, with correct Reaction/held-spell ownership, one Ray damage, Slow expiry and turn recovery. |

The parent is the feature-branch repair parent, not a previously released master. Its two failures follow successful supported casts and Ready; the runner requires their exact structured behavioral witnesses, not arbitrary nonzero status. Setup operations match across all three revisions. Parent/repair full setup states match; current adds only empty `movementCostAreas`, retained explicitly in raw deltas.

Two distinct histories are executed at three author revisions, six executions total. Each successful pair submits 52 runtime operations: 50 accepted and two intentional wrong-responder refusals with unchanged state/pending work, followed by legal retry. These are runtime operations, not SDK callbacks or completed battles. The sole independent current pair passes and reproduces both fresh raw histories byte-for-byte. All four frozen executable inputs and the 1,809-file current import closure match; historical source blobs and matched setup are independently verified.

Real historical worktrees use checkout-local workspace links, verified shared external dependencies and separate Vitest processes. Imported repository bytes match git blobs: 1,794 files at parent/repair and 1,809 at current, provenance counts rather than rule coverage. Focused TypeScript checking passes. Two earlier virtual-loader attempts stopped before tests and remain instrument failures. The final runner's exact result/dependency validators were checked against retained reports and links without replaying unchanged histories again.

This service uses `discoverBattleActs` and `settleBattleRuntimeTransaction`, with configured runtime-profile initialization and actual casts/Ready. The table's ability to perceive the failed-save trigger is an explicit premise. No character-creation, SDK, MCP or new MBT coverage is claimed; no cached engine is used by this service. Exact commands, hashes and attempts: `/tmp/lean-day29/wave6/production/`.

## Unchanged native first

The original 18-input Stable Heroism history still differs at its last end: production grants 3 Temporary Hit Points, unchanged Lean grants none. Five matched controls agree. Six histories contain 116 supplied inputs, 115 accepted and one deliberately refused/retried; 159 accepted runtime callbacks include automatic requested-fact answers. These are histories, not completed battles.

All original case objects and full SDK rows match the previous run. Four native raw differences are elapsed milliseconds only; only that field is excluded, with raw deltas retained. Snapshots add an empty `illusoryImages` field and a Ready observer excluding all four profiles, which adds no coverage. Fresh guarded engine build SHA256 `90e53b2cf2031d39ffaa678ab2f9b5ab3162ee8bec851fcc866d06c8a4b852d8` is byte-identical to Wave 5; 9,618 named production/reference/build inputs match current HEAD and the cached epoch. Native remains SHA256 `cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061`.

Commands, exact histories and deltas: `/tmp/lean-day29/wave6/replay/{run-unchanged.sh,provenance.json,full-history-delta.json,unchanged-native/receipt.json}`. This does not qualify a new native binary or full inventory.

## Public Stable result

A frozen, unshipped public `Dnd/Step.lean` candidate adding 84 lines reaches a Stable pending question through actual `step` after a legal `Ready` End Turn, preserves that question on refusal, then accepts 3 and reaches the living successor with Temporary Hit Points 3 and each mark once. These are focused model witnesses, not the original 18-input history or a general scheduler proof. Fresh Step/Same/Fuel compile; unchanged Invariant fails at line 647, requiring the new advance result to equal the old `nextTurn` result.

An ordinary-kernel baseline theorem rules out every existential middle state in that old decomposition: the unchanged-turn branch cannot reach the new Stable actor; the `nextTurn` branch must select an actor with `actsAt=true`, while the desired Stable pending actor has `actsAt=false`. This is a false old requirement for the repaired behavior, not just a missing tactic. Base and candidate module outputs are separated; candidate imports no baseline Invariant theorem. Independent exact-source guarded baseline and public checks both pass; the copied Ready-definition prefix and closure separation are verified in `/tmp/lean-day29/wave6/review/rules/independent-receipt.json`.

The candidate also leaves changed initiative order unqualified. No scheduler implementation is committed. Minimum next decision is authorization to replace the internal single-transition `settle_cases` decomposition with a phase-traversal certificate, retaining observable readiness/frame/turn/fuel/stack guarantees and the literal one-transition `nextTurn_same/spec` helper statements. Seven direct destructures were identified, not a complete proof-cost count. Author estimate: 6–10 active hours plus check latency and proof risk, not a delivery promise. Full qualification still requires proof gate, new native, six matched controls, scenarios, full fixed inventory and independent review. Evidence and candidate patch: `/tmp/lean-day29/wave6/stable/`.


## Scope and next decision

Production, Quint, workflows, BEDR and suppressions remain outside own edits; MBT bridge and old theorem/helper statements remain intact. No full scheduler qualification is claimed without its required proof gate, six matched controls, scenarios and full fixed inventory with explained deltas. Reused isolated writers/reviewers/caches, no new permanent tabs or consultants. Existing [#1333](https://github.com/dearlordylord/5e-quint/issues/1333) remains open, with zero comments at readback. These matched Hound results do not qualify its broader Cloudkill/Flaming Sphere cases or close it. No new current-master defect, issue or comment is claimed. Independent repair verification is useful; further Ready or #1716 variants and broader unchanged-input requalification have poor returns. The next useful decision is whether to authorize the internal Stable contract revision, rather than another isolated example.
