# Why does a refused Move still deal damage?

A battle can select the shared Core for the damage of an ordinary Move. The intended rule: once selected, that implementation applies the damage or the step is refused. The native writer never answers in its place. **This does not hold on `5155aac409`.**

## The counterexample

Both rows use the same scene: 22 HP, no Temporary HP, 5 feet through Spike Growth, damage roll 2 + 2. The selected callee refuses every request, so the only correct result is a refusal at 22 HP.

| Move                                       | Callee asked | Result          | Mover HP |
| ------------------------------------------ | ------------ | --------------- | -------- |
| No Opportunity Attack                      | yes          | refused         | 22       |
| Leaves the Ogre's reach; the Ogre declines | **no**       | **Ray offered** | **18**   |

In the second row the saved Move still names the selected implementation. Restoring it without the dependency would be refused, although that implementation takes no part in the step.

```text
Move selected: ID retained with the operation
  Opportunity Attack window opens and closes
  resumeMovementContinuation          calls resolveMoveAfterMovement without the callee
  Spike damage answered
  resolveSubjectMechanicalContinuation calls resolveMoveAfterMovement without the callee
    native writer applies 4, opens the damage response
```

The probe is `adae8af1c2` on `claude/1349-move-callee-fallback`: the 5155 source plus one two-row test. Twelve cases pass, the second row fails, Runtime types pass. The first version of the probe also failed its first row because it demanded exactly one callee call. A refusal is evaluated four times without an effect; the test now asks only whether the callee was asked.

Run it with `pnpm --filter @dnd/battle-runtime exec vitest run src/ordinary-move-spike-core-return.test.ts`.

## Two causes

1. **The callee is lost on return.** `battle-session-execution.ts:1281` and `battle-reducer/interrupt-continuation.ts:598` continue the Move without passing it. Executed above.
2. **Selection is recorded before scope is known.** `moveDamageImplementationForOperation` retains the ID for every Move. `supportsScopedMoveDamage` and `movementDamagePreparation` later exclude a Move that lists any provoked attack, carries a creature, or meets more than one damage request. Those Moves run natively under a retained ID. Read in code, not executed.

Fixing only the first cause leaves the second in place.

## Why the existing controls missed it

The poisoned second Move and the missing-dependency refusal do detect a fallback, but only on the path they walk. The Runtime scenes, the public games and the fixed Quint walk all provoke no attack. The model also has a single value at each choice, so it cannot reach this branch.

## A second, weaker gap

`settlePreparedMoveDamage` does not check that a callee which reports success ever applied the damage. A defective callee could return the untouched state and lose both damage and movement cost. The built-in `resolveNonHitDamage` always applies once, so no shipped path does this. Read in code, not executed.

## Next

Decide when selection becomes binding and what the save retains, then state expectations for the whole matrix before implementation: an attack declined, accepted, or listed with no Reaction left; a carried creature; two hazards. Each row runs directly and after a restore, with a refusing callee.

Source of the finding: [independent review by Gemini Neon](neon-review-5155.md) ([prompt](neon-prompt.txt)), verdict BLOCK. Earlier reviews of this code came from one model family. The coordinator checked both call sites and ran the probe. The review's carried-creature, two-hazard and restore sequences remain inferred.

## Decision on the binding rule

[Two independent answers and the decision](consilium/README.md): the choice is pinned with the root Move, covers each damage application, and refuses instead of writing natively. The section above states the matrix that must hold.
