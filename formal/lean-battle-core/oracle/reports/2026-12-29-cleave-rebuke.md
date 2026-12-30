# Fresh Cleave after primary-hit Hellish Rebuke

The focused qualification passes at candidate `33838284488e6d9fc21ed5e292bd4a658e8f2f69`. A Fighter’s primary greataxe hit damages a Warlock, the Warlock’s real Hellish Rebuke resolves, and only a surviving Fighter receives a fresh Cleave choice. This checks the boundary before the second attack begins. Prior Rebuke-facts Cleave histories instead react after secondary damage; those do not prove this boundary.

[The machine-readable receipt](2026-12-29-cleave-rebuke.json) preserves seven native/TypeScript paired comparisons, all `ok`, with distinct meanings:

| Checks | Reached behavior |
| --- | --- |
| Four HP/save attack histories | Fighter HP1 or5 × actual Dexterity die1 or20. Rebuke dice2+2 deal4 on failure or2 on success. Both HP1 paths become dying/Unconscious/Incapacitated at0 and receive no fresh Cleave choice or roll. HP5 paths survive at1/3 and complete legal Cleave. |
| One declined-Rebuke attack history | With Fighter HP1, Warlock declines Rebuke and Fighter completes Cleave; Warlock’s Reaction/slot remain available. |
| Two paired refusal/recovery variants | After downing and automatic turn advancement to the caster, wrong-phase `d20 15` is ordinarily refused with unchanged state, then legal end advances to the ally. |
| Two additional TS-only stale-Cleave controls | Stale `mastery-cleave @second:near-mastery-cleave` is ordinarily refused with unchanged state, then legal end recovers. These are excluded from paired-query and native-refusal credit. |

The four matrix paths and declined sibling are **five completed attack histories**, not five completed battles. The paired safety variants and extra TS-only variants add no independent attack-rule branches. All paths remain nonterminal: zero terminal battles, native winners, runtime fault injections or new production defects are claimed.

Every attack history reaches primary damage5+STR3, leaving the ordinary Warlock10→2 before its Rebuke offer. Accepted Rebuke spends the real Reaction and pact slot. Private TS accepted-damage state captures payment before automatic dying-turn advancement can refresh the Warlock’s Reaction on its own turn. Both engines’ normal Dexterity and2d10 frontiers are actual requests. Surviving and declined-Rebuke paths select the second creature, roll the extra attack and deal5 damage, Skeleton13→8. The SDK Cleave attack has `damageAbilityModifier:0`; both engines display the selected second target. An actual allied Fighter5 keeps the battle alive.

The four TS refusals preserve the entire actual session identity, pending identity/value and full state. The two native roll refusals preserve the whole public observation; private native state identity is not established. All six recovery ends across the paired engines and extra TS variants succeed. Since these commands arrive after turn advancement to the caster, they prove external stale-command safety, not an action offered to the dying Fighter. The direct timing assertions are the actual downed conditions and absence of a fresh Cleave frontier.

The SRD’s [Cleave sentence, equipment.md:98](../../../../.references/srd-5.2.1/equipment.md#L98), grants another attack and omits a positive ability modifier from its damage. [Hellish Rebuke, spells.md:3129–3134](../../../../.references/srd-5.2.1/spells.md#L3129), responds to actual damage from a visible creature within60 feet and gives a Dexterity save against2d10 Fire for half. [Unconscious, rules-glossary.md:1507](../../../../.references/srd-5.2.1/rules-glossary.md#L1507), includes Incapacitated; [line927](../../../../.references/srd-5.2.1/rules-glossary.md#L927) says, “You can't take any action, Bonus Action, or Reaction.” Recorded interpretation [A190](../../../../docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points) resolves the continuation gap: a primary attack that has hit continues, but a fresh Cleave is lost unless already rolled. This is an existing recorded policy, not a new ruling by this test.

Initial base was `1cdc97eb66d9a5e8235582a3d92da24e3f4a809a`. Run4 recorded parent `58d64d1b13d29cb8c2b388adbcb6f3a93cfcbe49` while the two new files were uncommitted. Their qualified hashes exactly match candidate338382: runner `20b426b2a54d8ca1675e2680f5c216c2e86818ba96ee2bd6f866d3e6146bcea8`, passive recorder `53cbd566fc3b24462062fe8efc2bbcfee1a16956eb54b716aaab2cdf002d337e`. The parent contains root adapterA `0014064a8a` and a local cherry-pick of separate adapterB `b874501a9dc19f45982228c7a0c28047b4d63d44`; this test does not own or duplicate those repairs.

All ten tested input/config/source/runtime hashes remain equal before/after. Production is frozen at `45e71b9e65b80655e34725479f20d581596dd6d5`, engine SHA-256 `37ae1468615ad2d584d2074dd4e5f5b5ce7eedfb0339804f33c184fe4a168be3`, read-only native `b5014f5c3668566eb15786969ea154ccae32a29641ad3b8b4c22ee6c5d27b9f9`, Node24.22.3. No native build, dependency install or regeneration was performed. Ignored generated sheets/vocabulary were copied unchanged from the qualified Rebuke-facts worktree; receipt hashes pin the bytes.

Exact successful command from `/tmp/lean1229/cleave-rebuke-worktree`:

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad bash /tmp/lean1229/cleave-rebuke/run-4.sh > /tmp/lean1229/cleave-rebuke/run-4.log 2>&1
```

The retained script fixes its own formal CWD, Node PATH, frozen DND_REPO/engine/native and evidence directory, then invokes `pnpm exec node oracle/fuzz/cleave-rebuke.test.mjs`. Guard acquisition09:08:49UTC; exit0. Exact script text, fixtures, file hashes and raw paths are in the JSON. `/tmp/lean1229/cleave-rebuke/run-4` retains ordinary raw rows, pending frontiers and actual operation/results. `node --check` and staged `git diff --check` pass; committed file bytes match the tested hashes and the candidate worktree is clean. Independent review passed exact338382 and independently recomputed all seven saved comparisons: `/tmp/lean1229/independent-review/cleave-rebuke-review.md` and `cleave-rebuke-reviewed.json`.

Earlier attempts remain separate and add no final counts. Run1’s legacy allied Skeleton was treated native foe, producing a false winner for the intended allied setup; the explicit nonterminal assertion caught it and the fixture changed to a character ally. Run2 retained the actual survivor target-label `DIFF`: TS displayed the original caster while both engines damaged the correct second target; separate adapterB repaired that observation. Run3 passed the matrix but a bare stale Cleave outside its offer was native `unsupported: Lean has no word mastery-cleave`; that aborted document is not a native refusal. The final test retains that protocol limit and separates TS-only stale Cleave from supported paired wrong-phase d20 controls.

Negative ability modifier retention, already-begun Cleave, general reaction composition, full native state identity, MCP capability readiness and Quint MBT are outside this focused unit. It makes no full-inventory, engine fault-detection, suppression retirement or pool-expansion claim. No observation normalization or production/Quint/model/workflow change is included.
