# Independent CODE complexity-repair carry

Verdict: **ACCEPT** for the exact five-file source candidate below. The reordered guard accepts exactly the same valid IntrinsicBattleSubject variants as the previously reviewed guard. No actionable source defect found. This is not a claim that the repair passed complexity or any new execution.

Base: `7b6252fdcbcbf6fc3bf53778e9be69e516a64608`.

| File | Current SHA256 |
| --- | --- |
| packages/battle-runtime/src/battle-act-composition.ts | `f11492c9ab1d7a76a941af6ae84656122f07a784e137514ec6b396f097f61875` |
| packages/battle-runtime/src/post-attack-weapon-change-presentation.test.ts | `c08ec78ff356a83384e1d2625c5da43b53f3cb15e069ff056185586b829b35d0` |
| packages/mcp/src/server.test.ts | `bf022d0601bc5a246fe957bf1985f7b78a20a97e1ff1889c43b5b9a806c40d4c` |
| packages/mcp/src/end-user-vertical.acceptance.test.ts | `654cd9d030f35caeca662e39224226958935c2d120fae4609ffde0e9e88fec77` |
| packages/mcp/src/attacks-in-a-turn-play.test.ts | `0b6f9014fcb1fc25dde94567388953cd65f8b6ef88d1718d08e32368a79a9911` |

Read current worktree CONTRIBUTING.md, complexity-repair-manifest.json, patch and rationale. Verified all five final hashes, the prior production snapshot hash57232468, and complete old-to-current production diff. Rechecked all manifest after-hashes while saving this report. The additional borrowed checked-numeric-boundaries-play.test.ts driver is unchanged at `697c25faf357705a2eb268088e1d3de5e7213c5612780791cbe619a8ab9d3678`; it is not a sixth authored change.

## Exhaustive guard assessment

IntrinsicBattleSubject is Exclude<BattleSubject, CharacterProcedureBattleSubject>. Inspected all weaponChange field definitions in battle-subjects.ts, their union membership and the off-hand/bonus variants. The field-bearing variants are:

| Valid subject family | Defined change possible? | Previous wrapper | New wrapper |
| --- | --- | --- | --- |
| action/attack (character attack) | optional AttackWeaponChange | format if defined | same |
| action/grapple or action/shove (weapon-change variant) | required AttackWeaponChange | format | same |
| action/grapple or action/shove (Ready-compatible variant) | optional Never; no defined change | return text | same |
| runtimeCommand/changeWeaponAfterAttack | required AttackWeaponChange | format after-attack words | same |
| runtimeCommand/releaseReadiedAction | optional ReadiedAttackWeaponChange | return text | same |
| runtimeCommand/releaseReadiedAttack | optional ReadiedAttackWeaponChange | return text | same |
| All other valid variants, including bonusAction, attackActionOffHandAttack, other runtime commands and readied spell/movement releases | no weaponChange field | return text | same |

Definitions checked: readied action/attack fields at930/945, post-attack field1043, Ready-compatible Never fields1111/1117, action Grapple/Shove fields1179/1185 and character Attack field1207. No bonus-action, reaction, companion or other-tag variant defines a usable weaponChange. There is no index-signature member admitting arbitrary fields.

Both guards return immediately for an absent/undefined change. Once a defined change is established, the only valid remaining non-runtime subjects are the three action kinds. Rejecting runtimeCommand with command other than changeWeaponAfterAttack therefore excludes both readied releases exactly as before and leaves only the original formatted set. It does not apply the post-attack wording to readied attacks/actions. This argument is over the actual typed subject union, not fabricated unvalidated objects with extra fields.

Only that entry guard changes. Everything after `const change = subject.weaponChange` is byte-identical to the prior reviewed version. The name Result, presentationIssue return, before-attack suffix, phrase/hand/custody helpers, output fields, subject identity, discovery ordering, drop holes and transitions remain unchanged. The subjects/custody files have no worktree diff. The unchanged consumer strings still select or expect the same actual main-hand weapons as assessed in code-consumer-carry.md.

## Verification boundaries

Read types-combined-01/receipt.json and canonical-complexity.log. On the PRE-repair source5723, the actual runtime typecheck exited0, MCP typecheck exited0, then complexity exited1 reporting withWeaponChangeSummary found9/expected absent. The combined wrapper exited1 and later tests/public stages were not run. Those results are preserved; they are not successful checks at f114.

The new guard's anticipated complexity8 is a source prediction only. Current owning typechecks, canonical complexity and planned consumer/public execution remain pending. There is no baseline/suppression change to bypass the original failure.

The earlier causal wrapper90/children0-1-0 remain bounded historical evidence for production96d (formatted5723 equivalence previously reviewed): three PASS, three literal-BASE intended assertion FAIL, three restored PASS, with the JSON-abbreviation postprocessing failure disclosed. The current union-equivalent guard introduces no identified behavior change, so prior behavioral reasoning carries. No fresh f114 execution is asserted, and the old causal runtime fixture does not execute the MCP consumers or prove all-menu uniqueness.

## Review hygiene

New-diff comments0; suppressions0; MUST KILL/HOLD flags none. Original reports remain unchanged. No source edits, tests, semantic compilation, complexity command, install, heavy operation or queue were performed. Only this report was written. No capability/PR/whole-menu readiness verdict is supplied.
