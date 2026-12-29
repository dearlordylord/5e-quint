Frozen research contract `f6be636dfdeedcbd3ee23fad10452b6557687d58`. Independent review applies to its predecessor `2b80b95aceba35245dd66e92e3802090515a68e8`; f6be adds that review’s admission/transfer and stale-token control. This is a prototype contract, not executed qualification.

# Returning to a selected Core caller

On `183622a7d4`, the Ready Ray test reaches the Fighter's legal Hellish Rebuke offer with 14 HP and Speed 20. The Core caller has already run the step after `yield*`. The assertion at `tactical-shift-core-return.test.ts:690` expects zero caller steps and sees one at `damage`. Three existing tests passed in the same ARM run with Node 24.22.3.

## 1. A speculative result owns its suspension

The trusted Core adapter yields `awaitNativeWindow` with the native result. For `needsHoles`, the executor stops at that yield and returns the same mechanical result with a private, symbol-keyed control value. Only the host can create it. `resume` closes over the suspended program and its existing capabilities. It receives the eventual native `resolved` result, updates the working state from that result, and advances the generator from the yield. If the native result is already `resolved`, the executor can install it immediately. An invalid result stops the execution. The Core caller only sees its opaque child value once the child actually returns.

```ts
type NativeResolved = Extract<BattleResolutionResult, { tag: "resolved" }>;
type CoreWaitBinding = Readonly<{
  routeId: BattleProcedureSelection["id"];
  subject: BattleProcedureSelection["subject"];
  outerCheckpoint: InterruptCheckpointIdentity;
  nativeCheckpoint: InterruptCheckpointIdentity;
}>;
type CorePause = Readonly<{
  resume: (result: NativeResolved) => BattleResolutionResult;
}>;
type CoreControl =
  | { kind: "corePause"; pause: CorePause }
  | { kind: "boundCorePause"; binding: CoreWaitBinding; pause: CorePause }
  | { kind: "deferredCoreReturn"; binding: CoreWaitBinding };
```

The symbol travels with that specific mechanical result through reducer spreads. A host evaluation that never reaches the yield carries no pause. Each prefix probe gets its own result. Evaluating a probe cannot overwrite a pending activation. The control is absent from `BattleState`, checkpoints, and save data.

## 2. The accepted question binds that exact suspension

`resolveAdmittedActiveInterruptSubject` has the admitted outer checkpoint and selected `BattleProcedureRoute`. It converts `corePause` to `boundCorePause` after checking that the result exposes a native interrupt decision, that the current frame is the new native checkpoint, and that its owning subject and active outer frame match the selected subject, route UUID, and outer checkpoint identity. For this experiment the native checkpoint has the existing `resolved` continuation. The adapter derives both nominal identities. The author supplies neither identity.

The private session projection for transaction evaluation carries a pause beside the normal projected result. Its shape also represents a deferred native return.

```ts
type OperationEvaluation =
  | { kind: "battleResult"; resolution: BattleRuntimeResolutionResult }
  | {
      kind: "corePause";
      resolution: NeedsHolesResolution;
      control: Extract<CoreControl, { kind: "boundCorePause" }>;
    }
  | {
      kind: "deferredCoreReturn";
      nativeResult: NativeResolved;
      binding: CoreWaitBinding;
    };
type CoreWaitOwner = {
  readonly control: Extract<CoreControl, { kind: "boundCorePause" }>;
  currentToken: BattlePendingTransaction | null;
};
type PendingSelectedProcedure = {
  readonly route: BattleProcedureRoute;
  readonly coreWait?: CoreWaitOwner;
};
```

`pendingProcedureRoutes` keeps `PendingSelectedProcedure` under the existing token. `settleTransactionOperation` binds the pause from the accepted `OperationEvaluation` only after ordinary settlement has produced `needsHoles` and the resulting token's session still holds the identified native checkpoint and active selected outer checkpoint. The public result contains the usual frontier. A discarded evaluation leaves no attachment.

## 3. The closing reducer reports a deferred return

An evaluation receives only the immutable binding in its private route options. It cannot access the activation. In `closeInterruptCheckpoint`, run `resumeContinuation` and retain object outcomes as usual. If the closed checkpoint's nominal identity matches `nativeCheckpoint` and the resolved state still has the matching active outer selection, mark the real native `resolved` result with `deferredCoreReturn`. A mismatched active route at the bound return is a defect. An unrelated inner closure follows its normal path.

The marked result bypasses active-interrupt completion and subject-completion projection, including `completeBattleResolution`, while it is in transit. This applies to unwind callers that receive the mark recursively as well as the direct closure. It carries the native state and outcomes produced by evaluating the reaction mechanics. The transaction-only projection converts the mark into `OperationEvaluation.kind === "deferredCoreReturn"` before building any resolved frontier and removes the control symbol from `nativeResult`. There is no provisional acts frontier, phase rewrite, or cleanup for the outer Tactical Shift. Ordinary evaluation and the unasked-answer prefix checks can see a terminal evaluation without running forward from it. The root `returnToInvocation` marker remains in its existing path.

## 4. The Runtime accepts the reply before advancing Core

The resume point is in `settleTransactionOperation` after `resolveOperation` has passed answer-ahead and unasked-answer checks, before the normal result is rebased and settled. Compare the returned binding object with the owner of the exact admitted token and session. Admission checks `owner.currentToken === input.transaction` before running any evaluation. Every transfer checks the same current-token equality again. Claim the owner by clearing `currentToken`, then invoke `resume` with the returned native result and its post-response state. The generator cannot see the previously cached world as the result of this reply. It does not replay the hit calculation or damage.

When Core completes, hand its mechanical result to `completeContinuedBattleSubject` for the selected subject and the existing lifecycle implementation. That consumes the active interrupt and resumes its native parent once. Project and settle the result with the accepted operation's existing checkpoint mode. If the resumed Core instead pauses at another supported native window, project its actual `needsHoles` result and bind the new activation from that evaluation. Keep its state and outcomes in the existing native continuation machinery. A technical failure cannot publish a partial new session or reuse an already advanced generator. The accepted history remains available for restoration.

## 5. Existing tokens and replay move the attachment

- Refusing an answer to the open native question preserves the activation. If Runtime returns the same token, leave the association alone. If it returns a retry token, move the current token only when the returned owner still contains the bound checkpoints. Keep the former token’s association as a tombstone, so admission rejects it before running or transferring the activation.
- A valid operation may open another native question above the same waiting checkpoint. Transfer the same `CoreWaitOwner` to that accepted token. Closing an unrelated descendant does not consume it. The next Core pause after an accepted completion creates a new `CoreWaitOwner` and leaves the previous owner claimed. If a native continuation replaces its waiting checkpoint without completing it, this trial must report an unsupported return shape. The trial covers checkpoint-backed `resolved` continuations.
- The existing invalid-batch path can still commit an accepted ordinary prefix. If that path ever installs a Core pause, pass the corresponding prefix's `OperationEvaluation` through `acceptedOperationBeforeInvalid` and bind only the pause from the accepted prefix that produced the retry frontier. Do not carry the outer invalid evaluation's pause or a later probe's pause. For an interrupt decision the refused follow-up keeps the exact response frontier.
- `replayPendingTransaction` already reconstructs the pending token from the retained settled root and accepted operations by selecting the stored implementation and UUID. It reconstructs the pause on the fresh token with fresh nominal identities, then checks the saved frontier. Restoring at Ray's response replays the first damage from 18 HP and does not run the caller's step. A later decline continues that fresh activation with the state after the response. There is no second journal or runner.

The strict test checks zero caller steps through damage, restore, and refusal. The decline from the returned retry must run exactly one step at 14 HP and Speed 20, before the Fighter heals 8 HP and ends the turn. It counts the initial native damage application separately from the recalculation during restore. An early return fails even with the correct 14 HP and Speed 20. Losing the caller fails the exact-one assertion after decline.

The ownership control keeps the exact Ray-response pair T0/S0, chooses Hellish Rebuke, and receives T1/S1 while its native question remains open. Repeating the legal selection with T0/S0 must be rejected before any reaction execution or ownership transfer. T1/S1 must still accept the answer and run the Core caller exactly once.
