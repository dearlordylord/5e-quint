**Recommendation:** Bind a callee only when an individual damage application is admitted to execute—never at Move start—record its ID on the invoking operation, run genuinely out-of-scope Move damage shapes natively with an explicit route disposition, and enforce execution mechanically with required types and opaque host-minted settlement tokens.

### 1. Binding moment, unit, and general rule

Bind **at admission of each individual damage application**—after movement, any Opportunity Attack (OA) window, damage roll, reduction, saves, and dispositions yield a concrete `(sourceId, targetId, amount)`—bound to **that single application** on the executing transaction operation, not to the outer Move ([battle-runtime-transaction.ts:3463-3474], read in code).

**General rule:** _Select and bind an implementation only at the entry boundary where that callee's own procedure is admitted to run, recording the selection on the admitting operation. Keep that binding for that invocation's lifetime and replay, and never fall back to native once bound._ (Matches [migration.md:27-29] and existing interrupt selection at [battle-runtime-transaction.ts:3966-3987], read in code.)

### 2. What a save retains and restore checks

A save retains `moveDamageImplementationId` only on operations in `pendingReplay.operations` ([battle-runtime-transaction.ts:413-419], [590-593], read in code) that actually entered the callee. Restore verifies `moveDamageDependencies` supplies every recorded ID, replays each tagged operation through its bound callee, and checks exact parity via `transactionReplayValueKey` ([battle-runtime-transaction.ts:2426-2481], read in code).

- **Pause before movement answer:** Callee not entered. Retains no ID; restore requires no `moveDamageDependencies`.
- **Pause inside OA window:** Movement is not yet applied ([movement-procedures.ts:261-274], [battle-movement.ts:62-66], read in code). Retains no ID; restore requires no `moveDamageDependencies`.
- **Pause at damage roll:** `NonHitDamageRequest` requires a resolved `amount` ([non-hit-damage.ts:1-5], [movement-procedures.ts:1600], read in code), so the callee is not entered. Retains no ID; restore needs no `moveDamageDependencies`, and the host's live deployment governs when the roll arrives.
- **Pause at after-damage response:** The operation supplying the final pre-apply fill ran the callee and opened `afterDamage`. Retains `moveDamageImplementationId` on _that_ operation (not `operations[0]`). Restore checks the ID exists, replays that operation through that callee (failing with defect if uninvoked), and matches the reconstructed `afterDamage` frontier ([battle-runtime-transaction.ts:2238-2248], [2474-2479], read in code).

### 3. Unsupported Move damage shapes

**Run natively and say so** for carried creatures, multiple hazards, or non-mover targets—recording no `moveDamageImplementationId`—while **routing post-OA single-mover damage through Core**.

`NonHitDamageHost` ([non-hit-damage.ts:13-22], read in code) settles one request, and native `ordinaryMovementDamageResponse` ([movement-procedures.ts:1908-1944], read in code) likewise omits carried-creature/multi-request `afterDamage` ([ROADMAP.md:65], read in code); routing them through Core would migrate further families. Refusing breaks legal D&D play under a scoped deployment ([migration.md:27], read in code). Post-OA Moves are _not_ unsupported: native already opens `afterDamage` for them ([movement-procedures.ts:1908-1927], read in code), and `supportsScopedMoveDamage` ([movement-procedures.ts:1794], read in code) wrongly excluded them.

### 4. Making silent native fallback impossible or mechanically detectable

Enforce three invariants at one choke point—`admitAndSettleMoveDamage` in [movement-procedures.ts] plus replay checking in [battle-runtime-transaction.ts]:

1. **Required settlement union:** Replace optional `moveDamageCallee?` ([movement-procedures.ts:1762], read in code) with required `moveDamage: MoveDamageSettlement` (`{ kind: "native" } | { kind: "deployment"; deployment; onDecision } | { kind: "replayed"; implementationId; callee; onInvoked }`). Omitting it at continuations ([battle-session-execution.ts:1281], [interrupt-continuation.ts:598], read in code) fails compilation.
2. **Disjoint dispatch + replay `invoked` guard:** Classify requests into `none | singleMover | nativeOnly(reason)`. `singleMover` under `deployment`/`replayed` has no native branch; `onDecision` reports `{ kind: "selected", implementationId }` (persisted on that operation) or `{ kind: "native", reason }` (no ID persisted). Replay returns `defect` if a tagged operation ends with `!invoked` (mirroring `called` at [battle-runtime-transaction.ts:3229-3251], read in code).
3. **Opaque host-minted tokens:** Keep `resolveNonHitDamage` generic ([non-hit-damage.ts:24-41], read in code), but instantiate `MoveDamageHost` ([move-damage-deployment.ts:13-21], read in code) with private-branded `AppliedMoveDamage` and `SettledMoveDamage` (like `BattlePendingTransactionToken`, [battle-runtime-transaction.ts:212-224], read in code). `settlePreparedMoveDamage` ([movement-procedures.ts:1801-1848], read in code) rejects any `"resolved"` return that did not mint and pass through both single-use tokens.

### 5. Smallest change set and deletions

- **[move-damage-deployment.ts]:** Add opaque `AppliedMoveDamage`/`SettledMoveDamage`, `MoveDamageSettlement`, and `MoveDamageRouteDecision`. (`non-hit-damage.ts` unchanged.)
- **[movement-procedures.ts]:** **Delete** `supportsScopedMoveDamage` (L1788–1799), `movementDamagePreparation` (L1696–1704), and the optional `prepareDamage` fallthrough (L1563, L1728). Add `admitAndSettleMoveDamage`, require `moveDamage`, and enforce token verification in `settlePreparedMoveDamage` (L1801–1848).
- **[interrupt-continuation.ts]** (L598), **[interrupt-lifecycle.ts]** (L112–150), **[dispatcher.ts]** (L655–669, L779–813, L2463–2487), **[battle-execution-composition.ts]** (L97–157), **[battle-session-execution.ts]** (L967–978, L1281): Thread required `moveDamage`; pass `{ kind: "native" }` on default entries.
- **[battle-runtime-transaction.ts]:** **Delete** `moveDamageImplementationForOperation` (L3463–3474) and root-only `transaction === null` tagging (L3160–3164). Tag only the invoking operation; scan all `pendingReplay.operations` in `restoreMoveDamageDependency` (L2368–2380); enforce `invoked` in replay (L2483–2504). (Wire schema likely unchanged since `PendingTransactionOperation` already carries optional `moveDamageImplementationId`—inferred.)

### 6. Strongest counterexample and cheap falsifying experiment

**Counterexample:** A Move whose damage spans a pause—two hazards separated by an `afterDamage` Reaction, or a future Core callee owning `rolledDice` and Concentration saves. Binding at `applyOnce` leaves pre-apply rolls outside the binding, and a single scalar ID per operation cannot represent multiple applications or prevent a deployment swap between Hazard 1 and Hazard 2.

**Falsifying experiment:** One Runtime test entering Spike Growth (or two hazards), pausing at `rolledDice` (or after Hazard 1's `afterDamage`), restoring with a swapped or absent `moveDamageDeployment`, and submitting the next fill. If the invariant requires one damage lifecycle (from its first damage hole) or all hazards of one Move to keep one implementation across restore, this falsifies `applyOnce` binding.

### 7. When to stop and reconsider the callee approach

Stop if: (1) adding a second non-hit caller (e.g., Readied Movement, [readied-release.ts:563], read in code) requires threading another per-callee parameter across reducer/interrupt layers, multiplying crossings ([migration.md:39], read in code); (2) Core damage must pause before returning, which a synchronous callee cannot do without duplicating `CoreWaitBinding` ([battle-core-wait.ts:24-44], read in code); or (3) host callbacks accumulate game ordering rules instead of Core owning them ([migration.md:29], read in code).
