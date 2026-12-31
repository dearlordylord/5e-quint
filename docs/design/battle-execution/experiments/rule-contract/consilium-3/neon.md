**Evidence note:** `vocabulary/README.md` and tonight's list of ~25 native Runtime errors are not present in this checkout; claims drawing on their numbers are marked `inferred`.

---

### 1. Option with a price: sixth kind, not `give`

**Decision:** An option with a price is a **sixth statement kind** (e.g. `allow`), not a `give` (`inferred`).

**Reason an outside author would accept:** In [rule-contract/README.md:10-16] (`read in code`), `give` means _"A fact that is true meanwhile"_. Every other `Given` in [schema.ts:144-158] (`read in code`) is a passive property evaluated synchronously in [truth.ts:119-165] (`read in code`). `Option` ([schema.ts:137-143, 380-386], `read in code`) is the only `Given` holding `pay`, `oncePerTurn`, and recursive `do: Operation[]`, dispatched imperatively through `optionsOf` and `payAndDo` ([core.ts:212-218, 868-886], `read in code`). Structurally it is a `Response` without a triggering `event` (`inferred`). Hiding an executable procedure inside `give` breaks the author's mental model just to preserve the number five (`inferred`).

**Effect on the overturn condition:** This triggers the literal clause _"a sixth kind of statement"_ in [rule-contract/README.md:40] (`read in code`). Treat it as a **taxonomy correction, not a contract collapse**: the five-kind set was designed from five reactive/passive rules ([rule-contract/README.md:27], `read in code`) and omitted player-initiated turn actions entirely (`inferred`). Amend the contract to six kinds (`give`, `allow`, `before`, `change`, `after`, `end`) and tighten the overturn bar to a 7th statement kind or a 3rd event phase (`inferred`).

---

### 2. Vocabulary cost and what the contract buys

**Acceptable, conditionally** (`inferred`). Words did not flatten in [prototype/README.md:107-115] (`read in code`), and the prompt's random-sample projection (270–410 words for 246 Units; Surface 169 vs 136 on 59 Units, `inferred`) shows the growth is intrinsic to SRD 5.2.1's long tail, not an artifact of this contract (`inferred`).

**What it buys over the native reducer even as words grow:**

- **Installation-order independence** by collecting all clauses before asking ([core.ts:666-760], [prototype/README.md:88], `read in code`).
- **Causal question identity and restart invariance** without rule-specific replay checkpoints ([identity.ts:1-28], [core.ts:62-97], `read in code`).
- **Centralized proposal/cancel/commit/tie/Concentration laws** instead of per-family interrupt recovery paths ([migration.md:71, 78, 91], `read in code`).
- **Decode-time placement validation** rejecting illegal costs/refs/scopes before play ([schema.ts:207-470], `read in code`).

**The one measurement that shows it buys nothing:** On a fresh random sample of 20 level 1–5 Units, the **fraction requiring edits to Core's scheduling/ordering/lifecycle laws** (beyond adding a pure leaf handler for a new word) exceeds 25%, or cross-rule defect rates fail to drop below native (`inferred`).

---

### 3. Verdict

**Change it, then build one pinned Runtime slice** (`inferred`). Promote `allow` to a sixth kind, strip prototype world/state ownership from Core so Runtime stays the single owner, and prove one real Battle Runtime + MCP + Quint slice before writing more fixture rules (`inferred`).

---

### 4. First slice connecting the contract to Battle Runtime and MCP

- **Procedure:** Pin the rule-contract engine behind the **already-wired `releaseReadiedSpell` interrupt route** (Readied Ray of Frost during Vampiric Touch, currently calling `resolveOrderedHit` in [candidate-ray.ts:154-158, 391-471], `read in code`) to resolve the hit, `before attack_hit` (Shield), damage commitment, and `after damage_taken` (Concentration + Hellish Rebuke) (`inferred`).
- **Ownership (single owner per concern):**
  - **Battle Runtime** remains sole owner of `BattleState`, costs (slots, Reactions), Holes/Fills, `BattlePendingTransaction`, SQLite continuation saves, and `CoreWaitBinding` ([battle-runtime-transaction.ts:440-612], [battle-core-wait.ts:1-193], `read in code`).
  - **Contract Core** owns only clause collection, causal ordering (`before`/`after`/`comesFirst`), and yielding typed intents (`ReadFact`, `Ask`, `OpenNativeWindow`, `ApplyEffect`) executed by a thin Runtime adapter (`inferred`).
- **What is data:** Only decoded JSON rule records for the slice (`shield.json`, `hellish_rebuke.json`, and the cantrip hit rule); no second `World` (`inferred`).
- **Pinning:** Register `rule-contract/ready-ray/v1` in `battleProcedureDependencies` ([battle-procedure-route.ts:1-33], [selected-ray-public-admission.test.ts:69-81], `read in code`). Runtime persists `procedureSelection.implementationId` in `PendingTransactionOperation` ([battle-runtime-transaction.ts:444], `read in code`) and refuses with `selectedProcedureDependencyUnavailable` if missing ([selected-ray-public-admission.test.ts:289-294], `read in code`).
- **What stays native:** Vampiric Touch cast/heal, targeting/spatial admission, HP/TempHP/death math, AC collection, sight, turn order, and MCP persistence (`inferred`).
- **Detection that new Core did not run:**
  - _Public MCP:_ Bind the legacy resolver under `rule-contract/ready-ray/v1` and assert failure at the first diverged frontier; also mutate one JSON rule parameter (e.g. Shield `+5` → `+1`) and assert the hit/miss frontier flips, while mutating legacy alone does not affect the pinned run (same causal pattern as [ordered-hit/README.md:148-154], `read in code`; `inferred`).
  - _Quint MBT:_ Replay independent RAW-derived traces ([ARCHITECTURE.md:83-106], `read in code`) against `rule-contract/ready-ray/v1` under reversed JSON rule order and verify removing one JSON statement breaks trace parity immediately (`inferred`).
- **Must NOT be connected yet:** Surface Dhall compiler, `allow`/Act discovery, `move`/`fall`/`endTurn`, multi-target AoE (`Fireball`), `world.ts` save format, or any family cutover (`inferred`).

---

### 5. What to delete, split, or move out of Core (2,000 lines) first

| Prototype code (`read in code`)                                                                                                        | Duplicated Runtime owner (`read in code`)                                                                               | Action before slice (`inferred`)                   |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `World`, `Save`, `open`/`submit`/`look` ([world.ts:7-143, 219-264], [core.ts:62-137])                                                  | `BattleState`, `BattlePendingTransaction`, `retainBattleRuntimeContinuation` ([battle-runtime-transaction.ts:487-612])  | **Delete** from Core; keep in fixture tests only   |
| Grid `at`, `apart`, `distance`, `cannotSee`, grid `push` ([world.ts:45-46], [truth.ts:152-158, 194-205], [core.ts:219-227, 1138-1155]) | Table spatial facts & `resolveObserverSight` ([observer-sight.ts:1-120]); grid violates [ARCHITECTURE.md:71-79]         | **Delete**; read sight/range via Host queries      |
| HP, Temp HP, death saves, Massive Damage, knock-out ([core.ts:1417-1545])                                                              | `damage-apply.ts` ([damage-apply.ts:1-250])                                                                             | **Move to Runtime** via Host `applyDamage`         |
| AC, conditions, Concentration, same-spell combining ([truth.ts:70-89, 130-149], [core.ts:1547-1603])                                   | `armor-class-collector.ts:99-149`, `combatant-conditions.ts:1-80`, `damage-apply.ts`, `combining-spell-effects.ts:1-80` | **Move to Runtime** via Host queries/effects       |
| `endTurn`, `fall`, `move`, judge `Fact`/`tell` ([core.ts:219-229, 577-662], [world.ts:155-217])                                        | `turn-order-advance.ts:68-83`, `movement-procedures.ts:1-200`, `environmental-fall-procedures.ts`                       | **Delete / split** judge `Watch` into test harness |

Keep only the ~450-line generic engine: [schema.ts], [identity.ts], and `before`/`itHappened`/`comesFirst`/`firstOf`/`responses`/`offer`/`payAndDo` ([core.ts:666-925]) over a `Host` interface (`inferred`).

---

### 6. Strongest counterexample and 1-day falsifying experiment

**Counterexample (split effect-state authority):** When `shield.json` executes `begin(modify_ac +5, until_start_of_next_turn)` inside the pinned slice, that lasting effect must be visible to _subsequent native_ attacks in the same turn via [armor-class-collector.ts:99-149] (`read in code`). If translating rule-contract `begin`/`give` into `BattleActiveEffect` forces the adapter to name `"shield"` or mirror native's exact per-spell effect structs, the contract cannot incrementally coexist with native Runtime (`inferred`).

**1-day falsifying experiment:** Wire `shield.json` + `hellish_rebuke.json` behind `rule-contract/ready-ray/v1` in one Runtime transaction test (no MCP changes): (a) Shield turns Ray into a miss _and_ blocks a native follow-up attack later that turn, (b) declining Shield runs Concentration + Rebuke with reload and wrong-answer rejection at every hole (`inferred`). **Falsified** if the adapter must hardcode a rule ID to write native AC/effects, or if reloading across a native window breaks causal question identity or `battle-core-wait.ts` single-return guarantees (`inferred`).

---

### 7. Native errors: repair now vs leave as Core acceptance scenes

Because production remains native until cutover (`inferred`; [ROADMAP.md:107], `read in code`):

- **Repair in native code now (`inferred`):** (1) Stale facts corrupting live play (wrong AC/Concentration/HP/slot state across Reactions), (2) lost questions or wedged continuations blocking retry/End Turn (like #1659, #1708, #1716 in [migration.md:163-250], `read in code`), and (3) special damage paths that bypass existing shared native helpers (`damage-apply.ts`, `spell-emanation-target-damage.ts`) when rerouting them is local.
- **Leave as frozen acceptance scenes for the new Core (`inferred`):** (1) Multi-rule simultaneous ordering ties that would require adding new bespoke replay cursors or pairwise rule-precedence code in native, and (2) cross-family reaction triggers (e.g., arbitrary third-party rules reacting to non-attack state changes) that would add new spell-specific interrupt frames contradicting [ADR 0010] / [ADR 0011] (`read in code`). Freeze _all_ ~25 errors as executable acceptance scenes gating future cutover (`inferred`).
