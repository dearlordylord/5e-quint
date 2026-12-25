# Wave 3: does Lean dissolve the rule combinatorics?

## The question

Production D&D has advantage sources, save modifiers, reactions, extra actions,
extra attacks, concentration, and they all combine. State exploration (Quint,
TLA, Spock) pays for every combination. Wave 2 has a closed `Awaiting`
enumeration and a Boolean budget: each new rule edits `step` and every global
proof. That design is the control, not the answer.

## Hypothesis

Rules are data. Global theorems are proved once, about the interpreter of that
data, for every well-formed rule set and every list of active effects. Adding
a rule then costs one data definition plus a decidable well-formedness check
(`by decide`) and local lemmas. No global proof is touched.

The experiment succeeds if, after the re-architecture, each added feature
changes zero lines of global proofs. It fails if features keep forcing edits
to the interpreter or its theorems.

## Three generic mechanisms

### 1. Modifiers are collected, not branched on

```lean
structure Contribution where
  attackModes   : List RollMode          -- on d20 attack rolls made by the bearer
  defenseModes  : List RollMode          -- on attack rolls against the bearer
  saveModes     : Ability → List RollMode
  attackBonus   : Int
  acBonus       : Int
  saveBonus     : Ability → Int
  extraAttackDice / extraSaveDice ...     -- e.g. Bless d4, supplied as input
```

`Contribution` is a monoid. A creature's total is the fold over its active
effects (`effects : List EffectInstance`, each with kind, source, duration).
Every d20 theorem (natural 1/20, monotonicity, advantage plus disadvantage
gives normal for any number of sources) is stated over an arbitrary
`Contribution`, so it covers every combination of effects at once.
A feature supplies `contribution : EffectKind → Contribution`.

### 2. Action economy is counters, not flags

```lean
structure TurnBudget where
  actions : Nat; bonusActions : Nat; reactions : Nat
  attacksLeft : Nat     -- attacks remaining inside the current Attack action
```

Extra Attack sets `attacksLeft := 2` when the Attack action starts. Action
Surge adds 1 to `actions`. Per-rest resources are a map `Resource → Nat`.
Turn termination is one generic theorem: a measure built from the counters
strictly decreases on every accepted non-`endTurn` input, provided no
feature's cost is zero (part of rule well-formedness).

### 3. Interrupts are a frame stack

`State.stack : List Frame` replaces `awaiting`. The top frame is the Hole.
A trigger (`attackHits`, `takesDamage`, `leavesReach`, `failsSave`, ...) pushes
`reactionOffer reactor trigger` frames for each creature whose features react
to it and who has a reaction left. The reactor answers use or decline.
Resolution pops the frame and the interrupted procedure resumes.

Generic theorems, proved once:
- progress: decline is always accepted, so no reaction can deadlock the battle
  (the class of defect Spock found in Command and Reactions);
- the stack depth is bounded (a reaction spends the reactor's reaction counter);
- popping resumes exactly the interrupted frame.

### Features as a small procedure language

```lean
inductive Op
  | attackRoll | saveRoll (ability) (dc source) | damage (dice) (type) (halfOnSave)
  | heal (dice) | applyEffect (kind) (duration) | gainBudget (counter) (n) | ...

structure ActionSpec where
  cost : Cost                -- which counter or resource it spends
  targeting : Targeting
  body : List Op
```

`step` interprets `Op`s. `ActionSpec.WF` is decidable (non-zero cost, body
well-scoped, dice bounds positive). Preservation, progress, termination,
replay are proved for all `WF` specs.

## Plan

1. Re-architect (one worker): migrate wave 2's `step` and theorems to the three
   mechanisms, keeping weapon attack, Second Wind, Sacred Flame as data.
   Record how many wave 2 proof lines survive.
2. Feature fan-out (parallel workers, one feature each, own file): Bless
   (concentration, extra d4), Shield (reaction, AC bonus until next turn),
   Dodge (disadvantage to attackers), Reckless Attack (advantage both ways),
   Extra Attack, Action Surge, opportunity attack (reaction on a trigger),
   Guiding Bolt (advantage on next attack), Hellish Rebuke (reaction damage),
   Resistance/Protection-style save bonus, concentration save on damage.
3. Each worker reports: lines of data, lines of local proof, and every line it
   had to change outside its own file. That last number is the result.
4. Combination theorems, stated once and checked against all features: e.g.
   any number of advantage and disadvantage sources resolves in one step; AC
   is base plus the sum of bonuses regardless of order; a turn terminates under
   any feature set; no reaction chain deadlocks.

## What would falsify the approach

- An `Op` vocabulary that grows with every feature (the interpreter is then the
  combinatorial object).
- Features whose interaction is not expressible through a collector or a
  trigger and needs a special case in `step`.
- Global proofs that must case-split on feature kinds.
