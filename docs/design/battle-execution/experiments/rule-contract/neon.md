## 1. The One Contract: Data-First Presences + Pure Moment Queries

One contract: **every rule is a serializable `RuleDef` in a catalog, attached to creatures or actions as `EffectInstance` data in `World`**. Rules never store closures in `World`, never mutate state directly, and never ask questions inside hooks (`inferred`).

```ts
type Moment =
  | {
      kind:
        | "beforeTarget"
        | "beforeRoll"
        | "beforeOutcome"
        | "onHit"
        | "afterMiss";
      attack: AttackFact;
    }
  | { kind: "beforeDamage" | "afterDamage"; damage: DamageFact }
  | { kind: "insteadZeroHp"; drop: DropFact }
  | {
      kind: "afterChange";
      change: "regained" | "moved" | "cast" | "ended" | "deathSaveFailed";
      creature: Id;
    }
  | { kind: "turnStart" | "turnEnd"; creature: Id };

type Offer = {
  name: string;
  actor?: Id; // "you can"; absent => mandatory
  cost?: readonly ("reaction" | "bonusAction" | "slot" | Resource)[]; // requires actor
  follows?: "damage" | "attack"; // partial-order edge
  persist?: true; // survives if source effect ends
  do: readonly Op[]; // Core-interpreted ops (data AST)
};

type RuleDef = {
  id: string;
  label: string;
  concentration?: true;
  gives?: Gives; // pure standing facts (AC, conditions, resistances, dice mods)
  ends?: Expr; // pure predicate AST over (self, world, moment?)
  when?: Partial<
    Record<
      Moment["kind"],
      (self: SelfRef, m: Moment, w: WorldView) => Offer | undefined
    >
  >;
  onEnd?: readonly Op[]; // runs once when this instance ends
};
```

_(In published Surface Dhall/JSON, `when` is `{ moment, guard: Expr, offer: Offer }`—no JS functions; `inferred`.)_

**Five rules as authored:**

```ts
// 1. Shield (capability on caster; begins timed effect)
{ id: "shield", label: "Shield",
  when: { beforeOutcome: (s, m) => m.hits && m.target === s.on ? {
    name: "Shield", actor: s.on, cost: ["reaction", "slot"],
    do: [op.begin("shield_active", { on: s.on, until: startOfNextTurn(s.on) })] } : undefined } }
{ id: "shield_active", label: "Shield", gives: { acBonus: 5 } }

// 2. Uncanny Dodge (halves confirmed hit damage before Resistance)
{ id: "uncanny_dodge", label: "Uncanny Dodge",
  when: { beforeDamage: (s, m) => m.fromAttackHit && m.target === s.on ? {
    name: "Uncanny Dodge", actor: s.on, cost: ["reaction"],
    do: [op.requireFact("canSee", s.on, m.source), op.scaleDamage("halfDown")] } : undefined } }

// 3. Hold Person (Core handles Concentration, Incapacitated, and dropping stale saves)
{ id: "hold_person", label: "Hold Person", concentration: true,
  gives: { condition: "paralyzed" },
  when: { turnEnd: (s, m) => m.creature === s.on ? {
    name: "Hold Person save",
    do: [op.save(s.on, "wis", s.facts.dc, { onSuccess: [op.endSelf()] })] } : undefined } }

// 4. Warding Bond (persist: true survives if bond ends before shared damage resolves)
{ id: "warding_bond", label: "Warding Bond",
  gives: { acBonus: 1, saveBonus: 1, resistance: "all" },
  ends: expr.or(expr.hpZero("by"), expr.distanceGt("on", "by", 60)),
  when: { afterDamage: (s, m) => m.target === s.on && m.amount > 0 ? {
    name: "Warding Bond", persist: true,
    do: [op.damage({ target: s.by, source: m.source, amount: m.amount, untyped: true })] } : undefined } }

// 5. Graze (weapon mastery attached to attacker's weapon)
{ id: "graze", label: "Graze",
  when: { afterMiss: (s, m) => m.attacker === s.on && m.flatDamage > 0 ? {
    name: "Graze", actor: s.on,
    do: [op.damage({ target: m.target, source: m.attacker, parts: [{ type: m.baseType, amount: m.flatDamage }] })] } : undefined } }
```

**May / Never:** In `gives`/`ends`/`when`, a rule **may** read current `WorldView` and `self.facts` and return data; it **may never** ask, roll, mutate, or call another rule (`inferred`, extending [attack.ts] and [misuse.ts], `read in code`). In `do`/`onEnd`, a rule **may** emit Core `Op`s (`damage`, `regain`, `begin`, `endSelf`, `save`, `roll`, `attack`, `scaleDamage`, `requireFact`); it **may never** write `World`/HP directly, end another effect, inspect question IDs/replay history, or encode execution priority (`inferred`, extending [limits.ts], `read in code`).

---

## 2. What Survives and What Is Dropped

- **Survive from A:** Pure-query hooks returning data offers ([attack.ts:119-133], `read in code`); `actor`/`cost` driving legality and Reaction placement ([attack.ts:57-64,450-456], `read in code`); contest loop reopening when hit/miss flips ([kernel.ts:62-68], `read in code`); `follows` partial-order edges ([kernel.ts:10], `read in code`); fixing `onHit` offers at the hit ([attack.ts:357-361], `read in code`).
- **Dropped from A:** Global `rules[]` list ([attack.ts:461], `read in code`); hardcoded `[bonuses, penalties]` Bless/Bane order ([attack.ts:288-303], `read in code`); feat-specific `rollsWeaponTwice`/`treatsLowDiceAs` flags ([attack.ts:75-76], `read in code`); out-of-contract `aimPastSanctuary` ([rules.ts:396-408], `read in code`); 2-order-only conflict check ([attack.ts:175-182], `read in code`).
- **Survive from B:** World-owned `Effect` lifetimes with `concentration`, `until`, `gives`, `ends`, `onEnd` (`over`) ([core.ts:76-135], `read in code`); fixed-point `endWhatIsOver` ([core.ts:327-340], `read in code`); unified `canReact` checking `reaction && !isIncapacitated` ([core.ts:294-297], `read in code`); pre-HP-loss damage pipeline ([core.ts:682-691], `read in code`).
- **Dropped from B:** Storing live `Rule` closures in `World.effects` ([core.ts:128], `read in code`) and closure-based `readied` ([rules.ts:276-288], `read in code`); unconditional dropping of ended-source tasks ([core.ts:421-429], `read in code`, fixed by `persist`); raw `amount` in `killsOutright` at 0 HP ([core.ts:714], `read in code`, fixed to use post-Temp-HP `rest`); `gives` as a closure ([core.ts:106], `read in code`); missing same-rule stacking (Core suppresses weaker/older duplicate `ruleId`s on the same `on`, `inferred`).
- **Dropped from both:** Positional answer replay ([ordered-hit/core.ts:132], [change-lifecycle/core.ts:216], `read in code`).

---

## 3. Author Concepts and What Bounds Growth

An author learns **5 concepts**: (1) Effect lifetime (`concentration`, `until`, `ends`, `onEnd`), (2) Standing `gives`, (3) `when` moments, (4) `Offer` (`actor`, `cost`, `follows`, `persist`), and (5) Core `Op`s (`inferred`).

Growth stops because **moments are the SRD's finite turn/action/damage boundaries (10 kinds) crossed with 3 causal phases (`before`/`on`/`after`)**, not per-Unit hooks (`inferred`). New Units compose existing `gives` and `Op`s (matching [ARCHITECTURE.md:45-64], `read in code`). Adding a moment requires an SRD rule that intervenes at a boundary no existing phase separates; feat-specific flags are banned in favor of general `Op`s (e.g., `rerollDamage`, `minDieFace`, `scaleDamage`, `inferred`).

---

## 4. Order, Cost, and "Who Decides"

All three derive strictly from `RuleDef` fields, never registration (`inferred`):

- **Who decides:** `actor` ("you can"). Omitted `actor` means mandatory; schema forbids `cost` without `actor` ([misuse.ts:14-15], `read in code`).
- **Cost:** Core checks `canAct`/`canReact` and resources, prompts `actor`, spends cost before executing `do`, and emits `afterChange("cast")` on slot spend ([attack.ts:199-200], `read in code`).
- **Causal order:** Core runs (1) `gives` + fixed-point `endWhatIsOver` -> (2) `before:*` (contests loop on outcome flip; damage runs hit-scale -> reductions -> Immunity -> Resistance -> Vulnerability -> Temp HP -> `insteadZeroHp` with attacker before target) -> (3) event's own coupled effect -> (4) mandatory/triggered non-Reaction offers (`onHit`, `afterDamage` including Concentration save, `onEnd`) -> (5) `cost` containing `"reaction"` (SRD: "immediately after its trigger", matching [attack.ts:450-456] and [movement-and-control/README.md:72-76], `read in code`).
- **When SRD leaves order to the player:** Core sorts presented choices canonically by `(ruleId, castingId, instanceId, targetId, name)` (eliminating A's duplicate-name fallback, [attack-lifecycle/README.md:214-215], `read in code`) and asks `world.active` (whose turn it is, SRD Simultaneous Effects) to order legal items—or choose the next actor in `beforeOutcome` contests ([attack.ts:334-345], `read in code`). Before running each item, Core re-checks cost/legality and skips it if its source ended unless `persist: true` (`inferred`).

---

## 5. Save/Replay, Question Identity, and Published Data

- **Saved data (pure JSON):** `{ catalogHash, txStartWorld, rootCall, acceptedLog: { questionId, answer }[], pendingQuestion }`. `World.effects` stores only `{ instanceId, ruleId, on, by, castingId, since, until, facts }` (`inferred`).
- **Replayed:** On restore or submission, Core deterministically replays `rootCall` from `txStartWorld`, matching each yielded request's `questionId` against `acceptedLog` (failing restoration on any mismatch; never falling back to index position, per [ADR 0011:135-145], `read in code`). Rejected answers leave `acceptedLog` unchanged (`inferred`).
- **Question identity:** `questionId = hash(sessionId, txId, prefixHash, causalPath, questionKind, subjectIds)` where `causalPath` records nested Core frames (e.g., `attack#1/contest#2/shield`) and `prefixHash` hashes `acceptedLog` so far. Sibling branches, identical Scorching Rays, or `[2,3]` vs `[3,2]` cannot collide ([battle-execution/README.md:309-319], `read in code`).
- **Published data:** Yes. Existing Surface Dhall files ([shield.dhall], [hold_person.dhall], [warding_bond.dhall], [rogue_uncanny_dodge.dhall], `read in code`) already express triggers, durations, early ends, and effects as data; compiling them to `RuleDef` JSON requires zero closures (`inferred`).

---

## 6. Cheapest Decisive Experiment and Five First Breakers

**Experiment:** A ~250-line JSON-catalog interpreter running the 5 rules above in one composite encounter (hit contested by Shield, Uncanny Dodge + Warding Bond + Cleric Concentration holding Hold Person, plus miss -> Graze -> 0 HP with Temp HP massive-damage check) under (a) all effect-insertion permutations and (b) JSON save/reload plus wrong-branch `questionId` rejection at every pause (`inferred`).

**Falsifies the contract if:** any of the 5 rules needs a closure in `World` or a `ruleId` branch in Core; any permutation changes prompts/state; any save/reload diverges or accepts a stale/sibling reply; or adding a 6th mechanic forces a new Core phase (`inferred`).

**Five mechanics that break it first (`inferred`):**

1. **Multi-target AoE (Fireball)** hitting bonded/relentless targets simultaneously (needs batched multi-target `damage` moment).
2. **Nested Counterspell + Magic Initiate free cast** (needs `beforeCast` splitting declaration, slot commitment, and free-use consumption, [ADR 0011:62-66], `read in code`).
3. **Ready action holding a Concentration spell** (dynamic player-authored trigger predicate + held slot across turns).
4. **Suppression-triggered cascades** (two overlapping Spike Growths or Antimagic Field where ending/suppressing one re-activates another mid-move, [movement-and-control/README.md:50], `read in code`).
5. **Chromatic Orb leap + Portent** (per-source die-face isolation on hits, [battle-execution/README.md:149-151], `read in code`, and pre-roll die replacement).

---

## 7. What Should NOT Be Built Now

- No production `packages/battle-runtime` migration or native reducer rewrites (`inferred`).
- No full Dhall-to-`RuleDef` compiler for all Units before the JSON prototype passes the decisive test (`inferred`).
- No VM/continuation snapshotter (QuickJS) or persistent tree library; JSON replay suffices until measured slow (`inferred`).
- No spatial/sight inference engine ([ARCHITECTURE.md:71-79], `read in code`).
- No old-save compatibility or migration code ([ARCHITECTURE.md:139-142], `read in code`).
