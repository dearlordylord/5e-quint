# Which earlier consequences change the next question?

The four scenes ask how ordered hits and shared fixture operations compose with healing, a Reaction, current AC, death and effect cleanup. The corrected deck passed on Node 22.22.2 at `b9f06ef80d02b7f30804d22acc0340018f4e58e8`, with Core frozen at `040a3259260d0954c507f7d6f0eacb7deac1740c`. Nine explicit variants and 32 weighted repeats produced 41 passing trials. The repeats select from those same nine variants. The strict TypeScript and formatting checks passed. [Expectations and local SRD references](expectations.md), [run output](run-b9f06ef80d.log)

| Layer              | Added scene boundary                                                                                     | Observed behavior                                                                                                                                                                                                                                  | Passing trials |
| ------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------: |
| Shared ordered hit | A cure changes whether the defender can answer Hellish Rebuke. The attacker still returns to the caller. | At 0 HP the defender goes straight to the later Cure Wounds roll and keeps the Reaction and slot. At 7 HP they can decline or spend both on Rebuke. Accepting records 5 damage on the striker before the later cure.                               |             13 |
| Shared ordered hit | Shield changes whether a later attack on the supplied same turn can use Fire's Burn.                     | Shield spends one Reaction and slot and stops the first 16. The next attack reads AC 20. A 19 misses and preserves Fire's Burn. A 21 hits and spends the last use for 11 damage including the shortbow.                                            |             10 |
| Fixture primitives | Capped healing changes the same fall's Massive Damage outcome.                                           | An 18-damage fall from 6 of 12 HP kills. A prior cure restores 6 HP and leaves the character alive after that same fall. The later healing operation gives 0 HP when dead and 7 HP when alive.                                                     |              9 |
| Fixture primitives | Spike Growth damage without a hit ends a prior Holy Aura before the response can install a replacement.  | The 4 HP loss opens the Concentration save. Failure ends Aura I. Accepting the synthetic replacement installs Aura II, and the original caller resumes and leaves it in place when its delayed cleanup runs. Declining leaves the aura slot empty. |              9 |

The first two scenes call Runtime's shared `resolveOrderedHit` through the attack fixture. The second pair uses the experiment's `Procedure` operations. The resulting delta is two ordered-hit boundaries and two primitive boundaries. The earlier series on the same frozen Core configured 32 ordered-hit sets and six fixture primitive sets. All explicit variants passed in 32 and five of those sets respectively. The four new configured signatures are distinct from those existing keys. The same-turn scene adds a downstream AC check to the existing Shield and Fire's Burn pairing. The counts describe these curated boundaries and branches. They carry no new native support claim and do not add to the earlier series' verified set totals. [Prior catalogue and counting rules](https://github.com/dearlordylord/5e-quint/blob/b9f06ef80d02b7f30804d22acc0340018f4e58e8/docs/design/battle-execution/experiments/composition-series/README.md)

## Can old cleanup erase a replacement?

The smallest control in this deck has three answers. Supply `[2,2]` for one measured segment in Spike Growth, fail the DC 10 Concentration save at Advantage and accept the synthetic replacement. The caller receives one damage result with amount 4, HP loss 4 and no hit. It sees Aura II before its delayed request to end Aura I. In a scratch copy, make `endAura` clear the current aura without checking the requested instance. All three answers and the returned damage still agree. The first divergence is the missing Aura II after old cleanup. With the same change the decline branch passes. [Reproduction and control](check.sh)

The original run at `69d5715998c7df55ad8de121c6a1686aecfb83f4` used an attack bonus with zero ability modifier on damage. An independent SRD read identified that mismatch. The corrected shortbow cases use +3 Dexterity on damage, adjust the dice to retain 4 shortbow damage, and preserve the earlier predictions for the legal questions and resulting HP. The corrected sampling weight uses level 1 as the first access to two attacks on one turn. The shortbow scene supplies Extra Attack at level 5 as its premise. [Weapon damage modifier](../../../../../.references/srd-5.2.1/playing-the-game.md#L1158), [corrected setup](expectations.md)

## Which work would another rule need?

The synthetic Aura response uses the existing damage response, question, effect update and identity-scoped cleanup operations. It required no edit to the interpreter or existing rule definitions. The healing caller uses the existing heal operation before and after the attack. These are authored fixture procedures. Surface publishing, native turn and cast admission, movement or fall geometry, timed expiry, restoring a battle, and the Quint and MCP checks remain outside these scenes. The existing bridge and production route have their own verification.

## Reproduce

From the repository root with Node 22.22.2 and the workspace dependencies installed, run the bounded batch under the normal resource lock.

```sh
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad \
  bash docs/design/battle-execution/experiments/composition-series-diverse-evidence/check.sh
```

The recorded run reused the dependencies from an offline checkout at the frozen base. The realpath in the log confirms the shared ordered-hit source came from the local worktree. The control archives the tested source revision and changes only its scratch copy.

## Follow-up on the level 1 Fighter's HP

The Cure Wounds and Hellish Rebuke scene in `b9f06ef80d` inherited 22 HP for the attacker from the common fixture. Revision `14f8bfcf474d000c2d0b37031f4ebe9720e2720f` starts the level 1 Fighter at 12 of 12 HP with +2 Constitution. The defender still starts at 4 of 12 HP. Accepting Rebuke deals the same 5 Fire damage and leaves the Fighter at 7 HP before the next healing question. The Fighter retains 12 HP when the defender declines or receives no offer. [Level 1 Fighter HP](../../../../../.references/srd-5.2.1/character-creation.md#L611)

The locked local rerun on Node 22.22.2 passed strict TypeScript, formatting and all 41 trials. Its nine explicit variants, 32 weighted repeats and four scene counts match the earlier run. The scratch cleanup mutation still fails when Aura II is installed and passes when the replacement is declined. [Follow-up run](run-14f8bfcf47.log)
