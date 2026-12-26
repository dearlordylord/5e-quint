# Dagger choices after stow/drop

The two same-text choices refer to different physical Dagger copies. Throwing the Dagger just equipped and drawing/throwing another carried Dagger leave different weapons in hand and on the ground. Do not remove one canonical act to hide this presentation failure.

This report reads frozen7a1 source and already-saved public replies. No new play, build, queue, compiler or production edit ran. All ten public scenes remain completed; all four duplicated label/summary groups per surface remain sticky failures. Neither duplicated Dagger attack was itself selected/rolled. Its future custody consequence below is source-derived, not new runtime or BASE evidence.

## Actual evidence

- `actual-dagger-profile-inputs.json` contains each surface's actual finalized build and initial stow-scene caster snapshot, with original JSONL hashes. The character owns THREE Daggers, initially carries all three, holds Quarterstaff in the main hand, has no off-hand weapon or attunements, and has Wizard5 progression and STR10/DEX13. The actual snapshot contains Quarterstaff procedure0, Unarmed Strike1 and other-owned procedures2/3/4. Full issued references are retained; these ordinal descriptions are only shorthand in this report.
- `remaining-character-dagger-pair.json` contains the actual duplicated subjects/initial holes on both surfaces. Both change `main:weapon_dagger` into `mainWeapon`, and both select DEX/piercing/thrown. Procedure references2 and3 differ. The change object is equal; that does NOT mean the attacked object bound to each procedure is equal.
- `dagger-source-chain.json` binds exact source paths, function line numbers and SHA256. Source-derived copy/profile interpretation is kept separate from the public snapshot, which does not expose full internal attack payloads.

## Copy and profile chain

`packages/character-battle-runtime/src/battle-character-build-projection.ts` maps owned quantity3 through `characterOtherOwnedWeapons`, `ownedWeaponSpareCopies`, `ownedWeaponCopyAttacks` and `ownedWeaponCopyObjectId`. With no Dagger initially selected in the loadout, the copies are `main:weapon_dagger`, `main:weapon_dagger#2` and `main:weapon_dagger#3`.

The first-copy and other-copy projection branches can differ for Pact of the Blade or attunement. This actual Wizard build has neither. Both branches here use the same `weapon_dagger` Unit, class/proficiency/ability inputs, ordinary main-slot projection and one-handed grip. The authored `packages/surface/content/weapon_dagger.json` is1d4 piercing, Finesse/Light/Thrown20/60. The common physical-ability selection chooses DEX+1 from the saved scores. There is no different damage die/type/modifier, attack mode/delivery, magic/attunement or grant/source identified for these copy projections. This compares the exact constructor inputs/source semantics; it is not a fresh internal runtime profile dump or damage roll.

`battle-reducer/creature-state.ts::characterInitOtherOwnedWeaponAttacks` preserves the separate `weaponObjectId` for each admitted copy. `attack-execution.ts::admitCharacterAttackExecution` binds the main weapon, then Unarmed Strike, then each other-owned copy. Applied to the actual snapshot/layout above, procedure2 belongs to first Dagger; procedure3 to copy2; procedure4 to copy3. These object/procedure fields differ while the actual copy mechanics above are equal.

`battle-reducer/battle-discovery.ts::weaponChangeAttackActs` asks for attacks AFTER the proposed equip. `owned-weapon-custody.ts::ownedWeaponChangeAttackQuery` and `originWithWeaponInSlot` put first Dagger/procedure2 in the main hand, remove that copy from other-owned bindings, and leave copies2/3 carried.

`attack-damage-apply.ts::characterAttackActionOptions` concatenates `mainWeaponAttackOptions` and `carriedThrownWeaponAttackOptions`. The first supplies the throw of newly equipped copy1/procedure2. The second supplies the draw/throw of carried copy2/procedure3. `owned-weapon-custody.ts::offeredOtherOwnedWeaponAttacks` collapses interchangeable carried copies by `interchangeableCopyKey`, which removes object/procedure identity before comparing the attack. Thus carried copy3 is represented by carried copy2; the held and carried sources remain separate.

`thrown-weapon-release.ts::stateWithThrownWeaponReleased` puts the resolved `attack.weaponObjectId` on the ground. It does not merely drop the equal posted `weaponChange.objectId`. Therefore procedure2 throws the newly equipped first Dagger and empties that hand. Procedure3 throws the other carried copy2 while leaving the first Dagger equipped. These are source-derived alternative consequences, not two extra executed plays.

## Exact typed lookup, not ordinal arithmetic

The correct existing lookup is already used by `battle-act-composition.ts::intrinsicSubjectPresentation`:

```ts
const attack = attackOptionsOfSubject(state, attackSubject).find((candidate) =>
  boundAttackExecutionSelectionMatchesOption(attackSubject, candidate),
);
```

`attackSubject` is the existing private `WeaponAttackActSubject`. `attackOptionsOfSubject` returns `readonly BoundSupportedAttackActionOption[]`. For ordinary action subjects carrying a weapon change, it calls `attackActionOptionsAfterWeaponChange(state, actorId, weaponChange)`; without a change it calls `attackActionOptionsForActor`. The off-hand action variants use `offHandAttackActionOptionsForActor`. It therefore already chooses the correct post-change/current attack set.

`battle-action-options.ts::boundAttackExecutionSelectionMatchesOption` requires exact `selection.procedureRef === attack.procedureRef` and matches selected ability, damage type, delivery and ammunition. Narrowing the result with `attack.kind === 'weapon'` yields the existing `BoundCharacterWeaponAttackActionOption`, whose typed `weaponObjectId` is the ATTACKED object. That is the field to compare to the posted equip change. Do not parse procedure JSON or infer object identity from ordinal2/3.

A secondary existing base-binding read is `characterBoundWeaponAttacks(actor).find(bound => bound.procedureRef === subject.procedureRef)`. It can locate stable object identity, but the existing selection-aware `attackOptionsOfSubject` lookup above is preferable for presentation because it already handles prospective equipment, active variants and the full current selection.

## Where meaning is lost and smallest candidate seam

`intrinsicSubjectPresentation` resolves the selected bound attack but presents only its Unit name/procedureRef. `stat-block-presentation.ts::attackActionOptionPresentationName` returns Dagger for each physical copy. `attackWeaponPhrase` says `by throwing Dagger`; `withWeaponChangeSummary` then appends the same first-Dagger equip sentence. Neither text names the relationship between the ATTACKED copy and the CHANGED copy.

The smallest candidate is a new PRIVATE role-text join at the character weapon-attack arm of `intrinsicActPresentation` (currently~391) using the existing typed lookup above. Keep `BattleActPresentation`/public tool shapes unchanged. For this posted equip+throw collision, compare the resolved attack object's identity with `subject.weaponChange.objectId` and describe either throwing the Dagger being equipped, or drawing/throwing another carried Dagger while keeping the newly equipped Dagger. Use meaningful roles and actual Unit names, never ordinals/copy IDs.

This should also handle the GENERAL NO-WEAPON-CHANGE case: `attackOptionsOfSubject` resolves the current actor's attack set without a prospective change. A main-hand Dagger throw and a different carried Dagger throw can coexist when copies are owned. Classify the resolved attacked object's current effective custody, rather than assuming every named Dagger is in hand. Existing `characterEffectiveLoadoutFromOrigin` plus `loadoutWeaponIsHeld`/`loadoutWeaponIsStowed` and actual object custody distinguish held, stowed and other carried sources. With a posted change, use the corresponding existing `ownedWeaponChangeAttackQuery` actor/equipment projection when a current-hand role is needed. Do not label a stowed selected-loadout weapon as currently held. A restrained implementation can append role wording only for same-name collision groups, preserving unambiguous existing text; root's architect chooses that policy/boundary.

Do not deduplicate, change discovery, canonical subjects/holes/options/order, attack rules, inventory or custody mechanics. The role difference is already real. No new public API is needed.

## B9ad overlap boundary

Read-only comparison used B's retained `1615-1621-combined/combined-final.patch`, `complexity-extraction.patch` and `refactored-source-manifest.json`, binding9ad15d31b6fd5b487b8440db214521573853cde2. B changes the stat-block damage suffix INSIDE `attackWeaponPhrase` and the Dash branch/fallback extraction INSIDE `intrinsicActPresentationText` / new `intrinsicFallbackPresentationText`. It does not change `intrinsicActPresentation`, `intrinsicSubjectPresentation`, `attackOptionsOfSubject` or `withWeaponChangeSummary`.

A role join in the earlier private character attack composition arm, plus a separate new focused test file chosen by root, can avoid B's exact function bodies. Do NOT edit B's `attackWeaponPhrase`, Dash/fallback helpers or either B test file. Source line numbers differ between B's base and7a1, so ownership is by these exact function bodies, not their old numeric offsets. Final composition still requires normal carry/qualification; this read-only finding is not an additional independent readiness review.

The Ogre3 rolled/static groups remain separately dependent on PR1628. No BASE classification or waiver is claimed for either menu failure.
