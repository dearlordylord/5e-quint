# Independent CODE consumer delta carry

Verdict: **ACCEPT** for the exact combined five-file candidate below. No actionable defect found in these three MCP consumer hunks. The original production/runtime-test review and final-format carry remain valid and are preserved. This verdict is not runtime execution, whole-menu uniqueness, capability readiness or PR readiness.

Base: `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`.

| File | Final SHA256 |
| --- | --- |
| packages/battle-runtime/src/battle-act-composition.ts | `57232468a8cab71f9cbcf1171a40ae1606d50c578d7f028111f4642a624b87af` |
| packages/battle-runtime/src/post-attack-weapon-change-presentation.test.ts | `c08ec78ff356a83384e1d2625c5da43b53f3cb15e069ff056185586b829b35d0` |
| packages/mcp/src/server.test.ts | `bf022d0601bc5a246fe957bf1985f7b78a20a97e1ff1889c43b5b9a806c40d4c` |
| packages/mcp/src/end-user-vertical.acceptance.test.ts | `654cd9d030f35caeca662e39224226958935c2d120fae4609ffde0e9e88fec77` |
| packages/mcp/src/attacks-in-a-turn-play.test.ts | `0b6f9014fcb1fc25dde94567388953cd65f8b6ef88d1718d08e32368a79a9911` |

Read current worktree CONTRIBUTING.md, consumer-manifest.json, consumer-design.md, consumer.patch, the complete three-file diff against base7b, surrounding fixtures and every stow use in attacks-in-a-turn-play.test.ts. Independently verified all five final hashes and the three literal-base consumer hashes. Reconstructed each complete consumer file from its literal base using only the declared replacements: all reconstructed files match current bytes exactly. Rechecked final five hashes when saving this report.

## Correct weapon and hand

`server.test.ts`: the affected Fighter case uses createFinalizedFighterSheet → fighterCharacterBuild → completeManifestDraft. Its unchanged purchase/loadout fills buy weapon_longsword and place it in the main weapon slot wielded one-handed. The case selects the actual Longsword attack and resolves target, roll, damage use and damage before inspecting this menu. Replacing the two generic expected array entries with Stow Longsword held in the main hand, then Drop Longsword held in the main hand, names those same two physical choices in the existing producer order. The complete array and neighboring HP, pending transaction, wrong-actor refusal and end-turn assertions are unchanged.

`end-user-vertical.acceptance.test.ts`: createAndFinalizeFighterTwo purchases weapon_flail and equips it wielded one-handed in weapon. The scenario performs the offered Flail attack, asserts damage and then resolves Action Surge before inspecting the allowance still left by that attack. Its two array replacements correctly name Stow Flail held in the main hand and Drop Flail held in the main hand. No other array members, creation choices, attack facts, HP, Action Surge resource use, subsequent attack or ending behavior change.

`attacks-in-a-turn-play.test.ts`: labelled is exact `act.label === label`, and the sole changed selector now names Stow Longsword held in the main hand. All four TURNS rows containing stow immediately precede it with longsword; they are Fighter5 and Paladin5/Fighter2, each under nothing or Abjure Foes. The additional explicit stowed-Longsword/second-hit case also attacks with Longsword immediately before stow. Fighter legalFighterBuild traces to the Longsword purchase and one-handed weapon-slot preference; Paladin fixture purchases Longsword, and the preceding exact offered Longsword attack establishes the wielded choice. No Nick, Shortsword or Monk row uses stow. Both existing SURFACES still run these cases.

The revised stow selector distinguishes stowing from dropping instead of selecting the first of two generic labels. It introduces no prefix matching, wildcard, normalization, alternative fallback or change to the Table driver. Its empty answer list and zero-attack accounting remain identical. The following draw selector, expected attack totals, hit-HP assertion and end_battle path are unchanged.

## Scope and carry limits

Exactly five string-literal replacements occur in three consumer hunks. There is no altered logic, ordering, weapon identity, custody, mechanics, expected HP/resource result, subject/options, ending behavior, shared helper, snapshot, waiver or suppression. Production5723 and runtime-testc08 are unchanged. New-diff comments:0; new suppressions:0; baseline comment cleanup is outside this review. No comment deletion or MUST KILL/HOLD flag is proposed.

The earlier recorded causal 0/1/0 (three clean PASS, three literal-BASE intended assertion FAIL, three restored PASS) and the disclosed wrapper90 remain evidence only for the reviewed production/runtime fixture, as described in code-final-carry.md. They do not execute these MCP consumers. Consumer owning execution, touched-package typechecks, canonical complexity and final public menus/consequences are pending; no results are borrowed across those boundaries.

The integrator's root39 consumer delta must later be combined through normal merge and an exact resulting-diff assessment. These three old-base files are not authorization for whole-file overwrite or evidence that that later composition has run.

Read-only inspection only: no tests, semantic compilation, heavy commands, queue, install or source edit. Only code-consumer-carry.md was written; prior reports remain intact.
