# Train71 actual public declarations: independent CODE review

ACCEPT the actual declaration artifact for the deliberate two-field reviewed-ledger update. No unintended export removal, unrelated signature change, untyped widening or private filesystem-path leak was found in the complete63-file declaration delta. No product or ledger file was changed by this reviewer.

Source a97f33c29bd8435bd6afcaa607f3bbfc67d39e25, tree98adfce64bcb4eac176c9608731d98571f3a17c6. Read CONTRIBUTING.md, actual comparison/physical manifest/ordinary-child receipt/declaration review and the full actual declaration delta, with the owning current source and relevant local SRD Suggestion/Dispel passages. Prior independent source review remains a separate source verdict, not API evidence.

## Exact artifact comparison

Independently hashed all960 physical bodies:480 BASE and480 candidate. Each body agrees with its respective approved/physical manifest. Independently recomputed both bundles' path and content ledgers, total bytes, and changed-file inventory. Reconstructed every one of the63 unified-diff sections from the physical BASE/candidate texts: the retained complete-declarations.diff is exactly that comparison. It contains1,024 changed lines; repeated inferred expansions reduce to63 distinct changed line forms when indentation is ignored. Repetition was inspected per file/hunk, not counted as63 independent rule implementations.

There are417 byte-identical files,63 changed, no added or removed declaration paths. Size11014950→11069185 is +54,235 serialized declaration bytes, not a count of APIs or behavioral checks. Approved update is only:

- measure.bytes:11014950→11069185.
- contentLedgerSha256:c9b11b86a2c1b7db212667b21e584136eae89490122a4e4c6b3d35fcf4d0d864→5d7fd35fed5b812471e24c75cf05a1b7c5cb9ec854c24524a51e7a170d415797.

Keep measure.files480 and pathLedgerSha256 de07b1db2c7859c6b7e995d149b7344b569f2e0c8e4c009785e38defd9a6643d unchanged. Keep the historical comparisonBaseline unchanged. Full changed-body hashes, source hashes and actual receipt/diff hashes are bound in train71-api-code-binding.json.

## Meaning of the changes

1. **Shared duration fanout.** Surface DurationEndTriggerSchema adds target_completes_suggested_activity. Many public profile values infer deeply expanded executionSchema types containing the common spell-definition/casting/duration schema. That one union member consequently repeats in after-hit, area, healing, movement, damage, dispel, registry and other profile declarations, and in creature-spell-procedure/casting-facts/rule-facts/weapon-override/schema-nonspell. It does not add a new completion procedure to those unrelated spell families. Existing literals, required fields, callable parameters and returns remain; the added alternative belongs to their shared authored-duration vocabulary. The current profile objects use satisfies and retain their inferred schema type, explaining the large textual expansion without a matching large source diff.

2. **Authored target comprehension.** schema-spell exports TargetComprehensionRequirementSchema and adds optional comprehension=hears_and_understands_caster to the existing creature-target schema. Its schema/output/input projections repeat through the nested Surface mechanics shapes. This is an explicit literal, not arbitrary text or any. Current structural runtime admission consumes the addressed-target variant only where the spell profile requires it. Adding it to generic authored vocabulary does not promise every profile supports a comprehension-bearing record.

3. **Requested hearing evidence.** SpellAddresseeRequirement is the single literal casterSeesAndIsUnderstoodBy, imported/re-exported through existing spell and battle execution vocabulary. Optional addressee is carried by the save-gated-condition procedure, its mechanics facts and execution schema. The target-list question gains optional targetHearingFactRequest; its response fact retains typed casterId, targetId and sourceProcedureRef. The exact schema brands survive emission. It does not become an unscoped boolean or lose which caster/procedure asked. Existing source validates matching request lineage and rejects a known Deafened target; optional fields preserve the other procedures' shapes.

4. **Completion identity and effect ending.** BATTLE_RUNTIME_COMMANDS and the subject schema add completeSuggestedActivity with actorId, targetId and effectRef. Redundant sourceProcedureRef/sourceCombatantId remain rejected with optional Never. SpellConditionEscape adds optional suggestedActivityCompleted only on the caster-or-ally damage ending branch, and the corresponding schema projections carry the same restriction. The new ConditionEndedByCastersSide guard/type is a precise refinement of the existing condition/escape union; it introduces neither a new save representation nor a general mutation API. Consumers with exhaustive command switches must account for the new intentional command; that is the declared new operation, not an accidental unrelated signature break.

5. **Dispel occurrence identity.** BattleOngoingSpellOccurrenceRef adds condition as an exact activeEffectKind; the magic-suppression-specific union remains restricted. The corresponding battle codecs propagate the new kind. Public representation can now name the selected charm occurrence. Actual source still checks the live condition, charm/ending shape and retained spell execution for its effective level; representability is not blanket admission of every condition as a dispellable spell. No unrelated effect identity is removed or weakened.

These changes trace to SRD Suggestion's seen/hearing/understanding target, Charmed/damage ending and activity-completion clause, plus Dispel Magic's selected ongoing spell and effective-level check. A211/A212 document the implementation's table/admission/target-isolation decisions. The declaration artifact does not encode prose judgment, every missing sight/distance comparison, Ready or Extended support; no whole-profile claim is inferred from it. Existing declaration paths outside the changed63, including character-creation changes approved with BASE70, are byte-identical.

No new declaration contains <RUNNER-PATH>/, <HOST-HOME>/ or <WORKSPACE-PATH>/ paths. Existing type references/imports remain package-relative. No compatibility/migration export or old-save workaround is requested or added.

## Actual result and limits

The retained ordinary emission used native7.0.2, cache MISS; child exited1 after105.884s with matchesReview=false against the old reviewed measure/hash. Controller0 means collection succeeded. Neither is a strict post-update API pass. This artifact approval permits the explicit measured ledger change; it does not retroactively turn child1 into0. Future strict validation belongs to its own actual result.

No compiler, emission, install, test, generation, remote work or GitHub action was performed by this reviewer. Existing generation/guard/public/MBT/CI evidence is not borrowed as API approval or rerun evidence. No capability-ready or issue-closure verdict.
