# Bounded non-hit Core settlement experiment

Worktree `/tmp/1349-core-nonhit-scoped-move`, branch `1349-core-nonhit-scoped-move`, base `0ebf0f487586d9428a5d1531867e7c6f15c5e60b`. Setup only, implementation pending coordinator ALLOW. The frozen aliases and their qualification runs are separate.

## First executable result

Add an isolated variant to `packages/battle-runtime/src/ordinary-move-spike-core-return.test.ts` using the existing native Move and legal Ready fixture. Preserve its existing setup and answers. With no deployment, 22 HP and 4 Temporary HP take 4 Spike Growth damage. Expect 22 HP, zero Temporary HP, and a native damage receipt with the real source and mover, 4 damage, zero HP lost, and no Hit. Its declared, perceived Ready trigger should be offered. Run just this variant before changing Runtime. If the old path cannot offer the Ready at 4/0, stop there and preserve the first divergence.

## Types and boundaries

Names are provisional. Use repository result and operation conventions where they fit.

```ts
type NonHitDamageRequest<Actor, Amount> = Readonly<{
  sourceId: Actor;
  targetId: Actor;
  amount: Amount;
}>;

type NonHitDamageReceipt<Actor, Amount> = NonHitDamageRequest<Actor, Amount> &
  Readonly<{ hpLoss: Amount }>;

type NonHitDamageApplication<Applied> =
  | Readonly<{ tag: "applied"; applied: Applied }>
  | Readonly<{ tag: "rejected" }>;

type AppliedNonHitDamage<Actor, Amount, State> = Readonly<{
  state: State;
  receipt: NonHitDamageReceipt<Actor, Amount>;
}>;

type NonHitDamageHost<Actor, Amount, State, Outcome> = Readonly<{
  applyOnce: (
    request: NonHitDamageRequest<Actor, Amount>,
  ) => NonHitDamageApplication<AppliedNonHitDamage<Actor, Amount, State>>;
  withoutResponse: (
    applied: AppliedNonHitDamage<Actor, Amount, State>,
  ) => Outcome;
  respondToDamage: (
    applied: AppliedNonHitDamage<Actor, Amount, State>,
  ) => Outcome;
}>;

// Private native alias, specialized to CombatantId, the native damage amount,
// the prepared host's applied state and receipt, and BattleResolutionResult.
type MoveDamageCallee = (
  request: MoveDamageRequest,
  host: MoveDamageHost,
) => BattleResolutionResult;

type MoveDamageDeployment = Readonly<{
  implementationId: string;
  dependencies: ReadonlyMap<string, MoveDamageCallee>;
}>;
type BoundMoveDamageCallee = Readonly<{
  implementationId: string;
  settle: MoveDamageCallee;
}>;
```

- A private shared `resolveNonHitDamage<Actor, Amount extends number, State, Outcome>(request, host)` calls the admitted application once. On rejection it returns a separate rejection branch for the owner to report. On success it uses the actual receipt's `amount > 0` to decide whether to invoke the host's response operation. The native alias can lift the rejected branch into the engine's existing invalid result at its boundary. No Hit, durable grant or route identity in Core. Keep the effect interpretation small enough for a second fixture host to call the same procedure, and prove the fixture still performs a real write.
- `battle-runtime-transaction.ts` binds only one implementation ID to the ordinary root Move operation after transaction admission. Record it on that accepted operation separately from the interrupt selection. Normal retries take the owning binding. Restore resolves the ID before replay, and verifies it when restoring any pending owner without replay. A fresh unbound Move can run natively. A missing bound dependency returns the existing unavailable-dependency defect before evaluation. Never derive the binding from the current deployment during replay. Continue to use plain `settleBattleRuntimeTransaction`, including the existing ordinary fill admission.
- `battle-session-execution.ts` and `battle-reducer/dispatcher.ts` pass the scoped callee through ordinary mechanical resolution to the existing movement branch. Leave `BattleProcedureRoute.resolve` and child dispatch as they are. If a preceding movement interrupt can return into the supported scope without carrying this same owner-bound context, exclude that route before any damage write. Do not add a new entry or rely on an interrupt-only test API.
- `battle-reducer/movement-procedures.ts` checks the existing settled request list before the first damage write. Restrict to ordinary Move, positive turn movement spend, no carried creature, exactly one sourced request against the mover. Retain legacy processing for all other requests. Prepare with the existing native fill, Concentration and disposition logic before the call near :1638. Validate remaining fills before exposing a response. A per-call consumed preparation supplies the real `applyPreparedSlotSpellDamageWithResult` and receipt, loss checks and movement outcome. Reuse the original Move subject and open the existing after-damage continuation if Core calls the response operation. The selected path bypasses both the legacy writer invocation and its automatic response decision. The low-level damage writer, preparation and completion logic stay native.
- Put shared mechanics in a small internal module beside the existing shared attack procedure. Keep the typed Move deployment contract separate from interrupt routing. Runtime files above and one focused Runtime test are the initial edit scope. The fixture comparator is a separate, small use of the same callable procedure. MCP wiring, publication contract changes, unrelated damage families, author renaming, and generated files are outside this probe.

## Controls and stops

1. After the legacy 4/0 baseline, test the explicit deployment using plain transaction settlement, retain and restore, reject an outdated fill, answer the returned transaction, decline Ready on Move A, make a fresh legal same-payload Move B, release the held Ray on B, return to that same B, and advance initiative via End Turn. The poison-callee control branches separately after B has bound its implementation ID. Observe the HP write and receipt at the first frontier. Also check 4/4 and zero damage, and application refusal on an already consumed preparation. No receipt or applied flag in the saved data.
2. Remove the bound dependency before restore and require explicit refusal. With the bound implementation available, arm an observable callee refusal on a fresh post-restore legal Move to show the runtime still uses the selected procedure when asked to do new work. Verify the second Move gets newly admitted work without a ledger.
3. Mutate shared `amount > 0` to `hpLoss > 0`. The actual 4/0 write remains, but native Ready and fixture notification must both disappear. The 4/4 controls still produce their responses. Mutate only the legacy predicate separately. Explicit legacy control loses the 4/0 offer and selected Native/Core plus fixture retain it.
4. Stop at the first mismatch. In particular stop if the callee receives only a finished result, needs a new exported entry or widened interrupt resolver, the shared mutation does not change the native question, retention requires more than the bound ID, or a second owner can commit. Record the first observed divergence without supplying later answers. Keep the default Runtime route and existing Quint-to-TypeScript comparison. The probe does not qualify a migration or complete product support.

After ALLOW, run focused heavy checks only via the approved offload using Node 24 and the broad lock acquired inside the server. Preserve exact commands, SHA, stdout and test status for each relevant control.

## Handoff correction

Independent Terra reading found that the original summary could spend Ready on A before the fresh B control. The coordinator accepted the correction above: decline A, admit fresh B, release on B. The independently written expectations already specify that order. This corrects the plan, not an executed result.
