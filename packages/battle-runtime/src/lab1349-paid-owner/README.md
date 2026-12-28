# Admission-owned caller experiment

This laboratory selects the Touch caller at admission and tries to run the native Ray child through the existing transaction API. The first failing observation is the Ray release choice. The candidate has opened an interrupt stack with no pending transaction token. Runtime returns a defect with `unsettledInterruptStack`, depth 1. The child never begins, so this run establishes no result for the restored Touch damage or End Turn.

Use Node 22.19.0 and installed frozen pnpm dependencies. Run from the repository root:

```sh
LAB_SKIP_NATIVE_PARENT=1 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/composed-caller.test.ts
```

The command exits 1, with one candidate test failing and one damage-validator control passing. Removing the environment variable enables differential checks with the old parent; that first attempt also failed at the release choice. The comparator is optional and cannot make the child enter the transaction.

Package typecheck also fails: seven diagnostics in the laboratory admission helper and its damage consumers. The inferred invocation loses the repeat-duration refinement and is broader than the executable damage procedure accepted by the shared helpers. Vitest executes this experiment without that static check. The observed entry refusal is reproducible, but this candidate is neither typechecked nor suitable for production.

The admission helper uses shared target, attack and payment operations and supplies a resolved continuation marker. The child boundary is a test interception of `resumeContinuation` that throws a private return object. It has not been reached in this experiment. The caller manually manages resolution phases, installs the repeat effect, and applies damage and healing. These parts remain laboratory approximations.

An independent read-only review suggested that a foreign damage hole ID might pass. Source inspection and the second executable test refuted that claim. `validateSpellDamageFill` checks the expected damage hole as well as the dice. The control supplies valid 3d6 with an attack-hole ID and observes rejection.

The next discriminating change is a Runtime-owned entry that can bind the candidate's pending invocation to a native child transaction before opening its window. Its reply must return to that same invocation without readmitting the paid Touch cast. Preserve the old route and the failed witness while testing that ownership handoff. Adding a Touch payment receipt or dropping the unsettled-state check fails the migration conditions.
