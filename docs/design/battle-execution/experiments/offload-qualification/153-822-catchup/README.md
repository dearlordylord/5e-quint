# Frozen upstream catch-up audit for #1349

The qualification tip is `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82`. The frozen upstream is `822b65e5d7f3d407da07ce1b04589af0aa1dac74`. Their merge base is `2b0e317c5503b5f53083f917fbfb813408480b3e`. They have 279 and 199 unique commits respectively, and 18 paths changed on both sides. Fourteen are under `packages/`: one manifest and 13 source or artifact paths.

Git 2.39.5 ran the hypothetical merge below. Exit 1 reported four conflicted paths and provisional tree `ad5353fc8f66f3a988600209697eee0be27d9fda`. The tree still contains conflict markers. This command leaves the worktree and index alone. [Raw merge report](merge-tree.log).

```sh
git merge-tree --write-tree --name-only --messages \
  1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82 \
  822b65e5d7f3d407da07ce1b04589af0aa1dac74
```

| Conflicted path | Observed conflict | Smallest resolution to verify |
| --- | --- | --- |
| `packages/battle-runtime/src/battle-reducer/spells-resolve-release.ts` | One import hunk. The qualified tip imports `recordAttackRollDefenseHit` and the shared spell attack-hit helpers. Upstream imports `spellTargetRefusal`. The code below the imports auto-merges, including Ready defense and precise targeting/damage refusals. | Keep the imports from both sides and preserve the merged source. Check the direct targeting refusal and the same accepted roll after Shield. |
| `packages/mcp/src/play-session-continuation-descriptor.gen.ts` | One generated payload. The graph has 13,752 nodes on 153 and 13,771 on 822. | Generate from the combined authored schema with `pnpm --filter @dnd/mcp generate:continuation-codec`. |
| `packages/opaque-oracle/publication/oracle-trace.schema.json` | One generated JSON line. Both tips changed `BattleMechanicalOrdinaryHole` relative to the base. Upstream also changed `BattleFill`. | Run `pnpm generate:opaque-oracle-schemas` against the merged owners and inspect the combined question shapes. |
| `scripts/authored-id-collision-sites.jsonl` | Three hunks in exact sites: the Knock Out diagnostic in `attack-main.ts` and two Command-identifier occurrences in `triggered-reaction-spell-procedures.ts`. | Use the certificate writer `pnpm check:authored-id-dispatch --write` on combined source, then independently review the sites it emits. |

The output owners are listed in `scripts/regenerate.mjs`. The respective upstream output commits are `3f8ad53b2fe7a58b6ed4d966c3714cc513c59243`, `32de4d28ee0d6621d22e41a9a5e243d9027a6dbf`, and the refusal fingerprints `d089960c67c5d05eb882391046a5c803dd748d73` and `697ee49228cb1750a2b7ee5167867e7b394d6e75`. Existing generated snapshots from either side cannot show whether both input changes survived.

## Shared Runtime seams

- Defense and damage refusals. `3b4e037f6e5259932a4eee4c9477313ce7088e03` reports Total Cover through `spellTargetRefusal`. `2cfd1efe3e2346c3bf4a71a3634aa78043c882cd` preserves source damage adjustment and nearby-enemy roll refusals across the weapon, spell, triggered-reaction and feature reducers. The closest checks are Runtime `total-cover-refusals.test.ts` and `battle-runtime-ranged-close-combat.test.ts` and MCP `impossible-ray-target.test.ts` and `precise-damage-refusals-played.test.ts`. The combined Ready path should still ask Shield before Cold dice for a lawful target.
- Damage relationships. `08993ff31e41d328f03222a89cd6690bc2b992c6` exports the shared damage relationship input for feature-owned Dark One's Blessing questions. `a4e8d6d4a648d5ee7186af27ddff70e79ebae27d` keeps the mark's Blessing answer with its own damage. Those changes auto-merge through `damage-relationship-decisions.ts`, `marked-secondary-damage.ts`, and `unit-features.ts`. The nearest upstream Runtime test is `dragonborn-breath-weapon-runtime.test.ts`. The current Trip/Rebuke checks cover prior damage, actual HP loss and pending responses.
- Battlefield presence. `ca860ba62b465a99c9cf0f94f81db31d47da7ea1` uses `combatantOnBattlefield` for linked-defense damage sharing in `damage-apply.ts` so an away caster receives no share. `7b0fb67bce9e48b84fc70f4c68153996ff67b4d6` integrates Blink with existing shared spell/dispatch/state owners. `unit-profile-admission-blink.test.ts` is the focused upstream neighbor. This audit observed the rule change in source. Its effect on any resumed Core world read is untested.
- Movement. `c417cbf0ebda046fc191bcd8529d7836dc9e0103` distinguishes ordinary turn movement for self Levitate. `216e09d88e97dbd68551ee585003eaaf02f09645` composes it into current menus. In the merged parsing seam, `parseBattleMovement` passes this fact to the shared validator. Tactical Shift supplies budgeted movement with `spendsTurnMovement: false`. The closest checks are `unit-profile-admission-levitate.test.ts`, MCP `movement-question-play.test.ts`, and the existing Tactical Shift and Cloudkill movement regressions.

## Catch-up order

Create a separate branch from the frozen tips. Resolve the source import hunk and inspect the auto-merged shared owners before generating the three conflicted artifacts. Review the generated outputs independently, then qualify the merged SHA with the closest existing tests and the agreed Runtime/Quint/MCP and regeneration stability gates. The 153 results cover 153. The merge-tree result has no executable qualification.

## Deflect admission and the overlapping package paths

The upstream Deflect change is `60a5283c0149d20ebf3d3c15f8fe076e6e72a959`, delivered through `898272fae01ece8d8494ee1ba8219198feb4bdab`. It types and routes the attack target's Rage relationship fact through `attack-fill-set.ts` and `roll-trigger-relationship-facts.ts`. Its public regression `deflect-raging-attacker-play.test.ts` starts from the Barbarian's ordinary Greataxe attack and verifies the Monk's redirect. On frozen 822, the upstream delta leaves `interrupt-execution.ts`, `interrupt-lifecycle.ts`, `readied-release.ts`, `replay-continuation.ts`, and the spell-hosted weapon reducer byte-identical to the merge base. The modified `spells-resolve-release.ts` adds refusal details and has no `pendingAttackDamageReductions` consumer. The unchanged spell-hosted weapon reducer already carries reductions for its separate weapon attack owner. The upstream non-spiritual released-spell dispatcher reaches its targeted `spellAttackDamage` branch for Ray.

In the provisional combination, native `readiedRangedCantripAttack` admits only a level-zero, single-creature ranged spell attack. The replay projects the Ready command to `prepareReadiedSpellAfterHitWindow`, which refuses a pending reduction. The independent selected candidate also checks both returned defense reductions and replay options. Native `resolveAdmittedInterruptModifier` refuses before the spend when all four relevant facts match: the choice reduces attack damage, the stage is `attackHit`, the continuation replays, and the continued command is `releaseReadiedSpell`. The Greataxe regression has an ordinary weapon attack owner. This source trace finds no upstream reduction consumer for that Ready spell owner. Any change to the pre-spend rule needs executable evidence from that owner, and the merged branch needs both the unchanged Greataxe redirect and the actual Ready Deflect/Cutting Words refusal regression.

The overlapping package paths fall into these review groups:

- Build wiring, `packages/battle-runtime/package.json`. Upstream adds one script entry. This merged text can be checked mechanically for both entries.
- Derived public artifacts, `packages/mcp/src/play-session-continuation-descriptor.gen.ts` and `packages/opaque-oracle/publication/oracle-trace.schema.json`. Both conflict and need writer and semantic diff checks.
- Runtime source conflict, `spells-resolve-release.ts`. The import resolution is mechanical. The resulting resolver touches the behavior outlined above.
- Auto-merged Runtime behavior, `attack-main.ts`, `damage-apply.ts`, `damage-relationship-decisions.ts`, `dispatcher.ts`, `marked-secondary-damage.ts`, `movement-procedures.ts`, `spells-resolve.ts`, `triggered-reaction-spell-procedures.ts`, `unit-features.ts`, and `battle-state-execution.ts`. This includes source and protocol types for turn boundaries, damage relationships and defensive answers. Clean textual merges do not establish their composition.
