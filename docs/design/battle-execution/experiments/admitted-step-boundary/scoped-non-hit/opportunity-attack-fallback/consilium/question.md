# Consilium question: when is the shared Core selected for a Move, and what does a save retain?

READ ONLY. Do not edit files, run tests or use git write commands. Source under discussion: the checkout at /tmp/1349-claude-fallback (revision adae8af1c2 = 5155aac409 plus one probe test). Contract documents: ARCHITECTURE.md, docs/design/battle-execution/migration.md (see "How two implementations can coexist"), docs/design/battle-execution/ROADMAP.md, all in that checkout.

## Facts

- A battle host may supply `moveDamageDeployment` (an implementation ID plus dependencies). `moveDamageImplementationForOperation` (packages/battle-runtime/src/battle-runtime-transaction.ts) then retains the ID on the root operation of EVERY ordinary Move, before the movement answer is known.
- The Move owner prepares one non-hit damage application and hands it to the callee (`settlePreparedMoveDamage`, movement-procedures.ts). The callee applies it once and decides whether the after-damage response opens. Restore refuses if the named dependency is missing.
- `supportsScopedMoveDamage` and `movementDamagePreparation` exclude Moves that list provoked Opportunity Attacks, carry a creature, or yield anything but exactly one damage request on the mover. Those run on the native writer although the ID is retained.
- Two continuations call `resolveMoveAfterMovement` without the callee: battle-session-execution.ts:1281 and battle-reducer/interrupt-continuation.ts:598.
- Executed probe: with a callee that refuses everything, a Move with no Opportunity Attack is refused at 22 HP. The same Move after a DECLINED Opportunity Attack ends at 18 HP with the after-damage Reaction offered; the callee is never asked.
- `settlePreparedMoveDamage` does not verify that a callee reporting "resolved" ever applied the damage.

## Constraints

- Core procedures must not know about recovery, replay or Reactions pausing play. Default behaviour without a deployment must not change. No production switch, no migration of further rule families, no compatibility code for old saves. Checks, thresholds and hooks are not weakened. No new public test-only entry point.
- This experiment is meant to teach us the general rule for selecting an implementation, since the same rule will be reused for other callers.

## Answer these

1. At what moment should the selection become binding, and to what (operation, movement, each damage application, something else)? Give the rule in one or two sentences that a future caller can apply.
2. What exactly does a save retain, and what does a restore check? Cover: a pause before the movement answer, a pause inside an Opportunity Attack window, a pause at the damage roll, a pause at the after-damage response.
3. What happens for a Move whose damage the callee cannot take today (carried creature, two hazards, several damage requests): route it through Core, refuse, or run natively and say so? Why?
4. Which design makes a silent native fallback impossible or mechanically detectable, rather than merely tested? Name the types or the single place that enforces it.
5. The smallest change set in this checkout that achieves this, by file, and what you would delete.
6. The strongest counterexample against your own proposal, and the one cheap experiment that would falsify it.
7. What would make you stop and reconsider the whole callee approach.

Cite file:line for claims about code and mark each claim as "read in code" or "inferred". Maximum 900 words. State a single recommendation, not a survey.
