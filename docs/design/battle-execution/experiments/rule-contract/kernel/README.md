# Does the rule contract survive without its own battle?

**Status.** The interface and the prediction below were written before any kernel existed. Results follow in later commits.

## What is tested?

The [prototype Core](../prototype/README.md) owns creatures, Hit Points, turns, costs, answers and saves. Two reviewers said the same about it. It may meet the real battle only as a stateless kernel, and cut down to that it may buy nothing over the 53 lines of `ordered-hit.ts`.

The kernel receives a proposed event or a fact, and the rules in force. It says who may answer, at what price, with which operations and in what order, and names each question by its cause. Everything else belongs to a host.

## Frozen before the kernel was written

**The test, from the brief.** The experiment fails if fewer than a third of the 37 law scenes pass with state owned by the host (12 or fewer), or if the host needs more than 15 operations.

**How operations are counted.** One operation is one member of `Host` in [host.ts](host.ts), as `OrderedHitOperations` has seven. No member may join two requests that have nothing in common. Three members pass on words of the rules that the kernel does not read: `holds` five kinds of condition, `canPay` and `pay` five prices. Counted by every such word there are 25 operations, and by that count the experiment has already failed. The fixed test uses members. A reader who prefers the other count should know it from the start.

| Prediction                                                   | Value                                                                                                                                                     |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operations of the host                                       | 13                                                                                                                                                        |
| Frozen fight                                                 | 23 of 23                                                                                                                                                  |
| Frozen further rules                                         | 10 of 11. Great Weapon Fighting stops where the prototype stops                                                                                           |
| First author's scenes                                        | 15 of 15                                                                                                                                                  |
| Law scenes                                                   | 37 of 37                                                                                                                                                  |
| Law scenes that pass with a kernel that says nothing         | 4: `a-target-that-cannot-be-affected`, `killed-outright`, `an-archer-does-not-burn`, `too-large-to-push-too-far-to-burn`. They say nothing for the kernel |
| Law scenes that need more than `ordered-hit.ts` already does | About 10. The others need only that somebody finds the matching rules, asks, charges and checks the hit again                                             |
| Size                                                         | Kernel 450 lines, fake host 900                                                                                                                           |
| Where it is most likely to break                             | A casting answered by a casting, because the host's `pay` must call the kernel from inside the kernel's own call                                          |

## Which operations, and who could provide them today?

Files are in `packages/battle-runtime/src/battle-reducer/` at `562b29c933`. "None" means that no single function answers this today.

| #   | Operation      | Owner in Runtime today                                                                                                                                                                                                                                                                                                                |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `rulesInForce` | None as a list. Features are bound procedures, effects are active effects of each combatant, and each family finds its own, as `reactionRollOrDamageReductionChoices` (`reaction-modifiers.ts:447`) and `triggeredReactionSpellChoices` (`reaction-triggered-spells.ts:70`) do                                                        |
| 2   | `holds`        | Partly. Sight is `creatureChoiceSight` (`visible-creature-choice.ts`), creature type `battleCreatureType` (`domain-helpers.ts:160`), size `weaponMasteryPushCanMoveTarget` (`attack-roll.ts:805`). **Distance has no owner.** "The engine has no positions" (`battle-state-execution.ts:1626`), so the table states it with an answer |
| 3   | `canPay`       | `combatantCanTakeReactions` (`creature-state-leaves.ts:520`), `reactionModifierResourceAvailable` (`reaction-modifiers.ts:748`), `triggeredReactionSpellTurnResourceAvailable` (`reaction-triggered-spells.ts:228`)                                                                                                                   |
| 4   | `attackable`   | None. The table states reach and range with the target                                                                                                                                                                                                                                                                                |
| 5   | `ask`          | `openBattleInterruptWindow` and `maybeOpenAttackHitReactionWindow` (`interrupt-execution.ts:130`, `:860`) for Reactions, `needsHolesResult` for the rest                                                                                                                                                                              |
| 6   | `pay`          | `spendReaction` (`interrupt-execution.ts:190`), `spendReactionModifierResource` (`reaction-modifiers.ts:149`), `spendSpellCastResources` (`spells-resolve-resources.ts:125`). The casting's own window is `maybeOpenSpellCastInterruptWindow` (`interrupt-execution.ts:932`)                                                          |
| 7   | `savingThrow`  | `spellSavingThrowOutcomeHole` (`spells-damage-fills.ts:1453`) asks. Each spell procedure reads the result itself                                                                                                                                                                                                                      |
| 8   | `damage`       | `resolveDamageRelationshipApplication` (`damage-relationship-decisions.ts:587`) for one creature                                                                                                                                                                                                                                      |
| 9   | `begin`        | One procedure for each kind of effect, such as `applyCreatureSpellAttackHitEffects` (`spells-active-effects.ts`)                                                                                                                                                                                                                      |
| 10  | `end`          | `breakBattleConcentration` (`damage-apply.ts:263`) for Concentration. None for a single effect by its id                                                                                                                                                                                                                              |
| 11  | `push`         | `straightAwayPushAnswer` (`straight-away-push.ts:47`)                                                                                                                                                                                                                                                                                 |
| 12  | `attack`       | `followUpAttackEntry` (`triggered-use-stage.ts:546`) for the attacks it knows                                                                                                                                                                                                                                                         |
| 13  | `take`         | `applyDashToActor`, `applyDisengage` (`mobility-actions.ts:10`, `:28`)                                                                                                                                                                                                                                                                |
