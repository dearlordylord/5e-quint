**Recommendation: admit a scoped callee at the prepared native application boundary, and do not extend root selection.** This is a static read of `0ebf0f4875`; nothing was run.

## Why not root selection

- **It moves the wrong thing.** Opening `settleSelectedProcedureOperation` (`battle-runtime-transaction.ts:3165-3181`) to an ordinary Move makes the selected resolver the Move's resolver. It then either delegates the whole settlement, which moves no rules, or re-owns movement, fills and Concentration as a second owner.
- **The types have no root referent.** `BattleProcedureRoute` (`battle-procedure-route.ts:13-19`) carries an interrupt checkpoint and resolves an `AdmittedActiveInterruptProcedure`. A root Move has neither.
- **It is an API for the test.** `settleBattleRuntimeTransactionWithProcedure` takes a caller-supplied resolver, which is exactly the entry you ruled out.

## The contract

1. **Scope is decided before the first write.** The Native Move owner checks the pending requests, not the results: ordinary Move, no carry, positive movement cost, exactly one sourced damage request on the mover. Anything else stays on the legacy loop for the whole Move.
2. **The owner prepares, the callee applies.** The owner finishes all fill, Concentration and disposition admission, then hands over one prepared application at the point where `movement-procedures.ts:1638` now calls `applyPreparedSlotSpellDamageWithResult`. That helper (`spells-damage-fills.ts:2662-2683`) already returns state and receipt without opening a response, so it can be the host's `applyOnce`.
3. **Core makes the response decision.** Core calls `applyOnce` once and chooses on `receipt.amount > 0` whether to call the existing afterDamage opener. The selected path must bypass `ordinaryMovementDamageResponse` and the `damage.amount <= 0` test in `singleSourcedMovementDamageEvent` (`:1801-1812`).
4. **The callee arrives as a deployment dependency.** It sits beside the existing interrupt deployment, keyed by implementation ID; absent means native. Its type consumes a prepared Move damage application, never a subject.
5. **Only the ID is retained.** It is bound to the accepted root Move operation, and restore resolves it before replaying the Move. A missing ID refuses with the existing `selectedProcedureDependencyUnavailable`. No receipt, applied flag or ledger is saved.

This fits migration rule 1: the Move keeps its live route and the nested call uses the other one. The callee returns within one settlement step, so no implementation is suspended across a save.

## First executable proof

1. **Baseline, no product change:** unmodified legacy, 22 HP and 4 Temp HP, 4 Spike damage. It must end at 22 HP, 0 Temp HP, `amount 4, hpLoss 0`, with Ready offered.
2. **Selected callee, same scene, through plain `settleBattleRuntimeTransaction`:** same HP and offer, then execute the Ready, make a same-payload second Move with a fresh preparation, and End Turn.
3. **Shared mutation `amount` → `hpLoss`:** HP unchanged, with both the Runtime offer and the fixture notification gone.
4. **Old-only mutation of `:1809`:** the selected route and fixture are unchanged, and the explicit legacy route loses the offer.

## Stop condition

Stop at the first of these and send no later answer:

- **Baseline fails:** legacy does not offer Ready at 4/0. The opener or eligibility filters on HP loss, so a lost question cannot locate authority.
- **Callee is too late:** it can only receive a finished `BattleDamageResult` or `BattleResolutionResult`.
- **Delivery needs more than a dependency:** reaching the Move owner needs a new exported entry, a widened `BattleProcedureRoute.resolve`, or a dispatcher change beyond passing one dependency. I did not trace the dispatcher threading.
- **Mutation does not bite:** Runtime still offers Ready under the shared mutation.
- **Retention grows:** it needs more than the bound ID.

## Strongest counterexample

Silent native fallback on restore. Because the callee is atomic, nothing in the saved graph marks that it ran. Restore without the dependency replays the Move natively and reaches the same 22/0 state and the same Ready offer. The second Move and End Turn then pass with Core never executing.

Only two things detect this: the bound ID refusing on restore, and a poison callee armed after restore that the second Move's new application must hit. If the ID binding cannot be made lookup-only, the callee option collapses into root selection. That is the route gap to report rather than work around.
