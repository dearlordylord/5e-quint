**Use one contract. A rule is a time-bounded set of declarations about proposed changes and established facts.** Core owns the procedure that turns one into the other. A declaration can grant a property, alter a proposal, or cause something else to happen.

**Evidence limitation.** The supplied excerpts contain file headers but no numbered source text. All prototype assessments below are **inferred** from your summary. None is **read in code**. I cannot give honest file-and-line citations or verify the architecture documents.

## 1. The author contract

```ts
Rule = {
  while: Condition
  clauses: Clause[]
}

Clause =
  | Give(Property, Expression)
  | Before(Pattern, Response)
  | Change(Pattern, Transformation)
  | After(Pattern, Response)
  | End(Pattern, Condition)

Response = {
  when?: Condition
  optionalBy?: Creature
  cost?: Cost
  do: Procedure
}
```

Patterns bind participants and values. Conditions, expressions, transformations and procedures are typed data. Procedures compose ordinary game operations such as saving, dealing damage and granting effects.

Here is the author notation, omitting unrelated spell metadata.

```
Shield
  before Hit(attack, me) becomes final
    or MagicMissile targets me
    may me, spend Reaction and casting cost
      grant until start of my next turn
        give AC(me) +5 including triggering attack
        change MagicMissileDamage(me) to 0

Uncanny Dodge
  after Hit(attack, me) where I see attack.attacker
    may me, spend Reaction
      for this attack
        change Damage(attack, me, n) to roundDown(n / 2)

Hold Person
  for each chosen visible Humanoid in range
    Wisdom save against my spell DC
    on failure grant until spell ends
      give Paralyzed(target)
      after TurnEnds(target)
        repeat save, on success end this grant
  spell lasts Concentration up to 1 minute

Warding Bond
  while bond lasts
    give AC(target) +1
    give SavingThrows(target) +1
    give Resistance(target, all damage)
    after TookDamage(target, n)
      deal n damage to caster
    end when caster drops to 0 HP
      or separation exceeds 60 feet
      or spell is cast again on either participant

Graze
  after Miss(attack, creature) with this weapon
    may attacker
      deal attack.abilityModifier damage to creature
        of weapon.damageType
        increases only through attack.abilityModifier
```

`Give` contributes to a query. `Change` returns a transformation without asking or spending. `Before` can initiate an interrupt while the proposal remains revisable. `After` captures an occurrence that actually happened. `End` removes future applicability. Only Core executes procedures, asks questions, charges costs or mutates state.

Shield requires Core to reconsider the hit using the **same roll**. Uncanny Dodge binds a later reduction to that particular attack. Neither author manages a pause.

## 2. What survives

**Inferred — `attack-lifecycle/{attack,kernel,rules}.ts`.** Keep A’s pure queries, explicit attack facts and Core-owned resolution. Drop the eight steps as a universal author interface, fixed modifier ordering and feature flags. Target selection and attack entitlement must themselves be eligible subjects.

**Inferred — `change-lifecycle/{core,rules,limits}.ts`.** Keep B’s enduring grants, replacements and small procedures. Drop the requirement that an already-triggered consequence’s source remain live. Capture its bindings when triggered. Recheck continued applicability only where the rule requires it. Keep target sets intact through simultaneous changes.

## 3. Bound the vocabulary

Authors learn **six concepts** — lifetime and the five clause forms. They also need the game vocabulary their rule mentions.

Core exposes a new fact only when two otherwise indistinguishable situations require different legal outcomes. A miss qualifies. A Graze-specific event does not. Require a counterexample before adding vocabulary. Six forms are a design hypothesis, not a guarantee that the game vocabulary stays small.

## 4. Order, cost and authority

Derive precedence from dependencies and explicit timing. A roll precedes its determination. An interrupt precedes finalization. Damage reduction precedes taking damage. Capture all consequences of a simultaneous occurrence before resolving any.

Where the simultaneous-effects rule applies, offer the unresolved order to the person whose turn it is. The creature offered an optional Reaction independently decides whether to take it. Check eligibility and commit its cost once upon acceptance. Reevaluate remaining legal opportunities afterward.

I would **remove the unconditional Concentration-first assumption** from both prototypes. Establish whether the particular Reaction follows its completed trigger or shares timing with the save. Where the text leaves a genuine simultaneous choice, ask. Registration never breaks a tie.

## 5. Save and publication

Persist the starting state, pinned rule data, initiating action and accepted answers, including rolls and ordering choices. Replay the deterministic procedure to reconstruct the pending question.

Identify each question by its causal occurrence, stable rule instance and clause, bound participants, and question purpose. Distinguish repeated occurrences through their causal parent and game operation. Never use the answer’s array position. Validate the reconstructed question and legal answers before consuming an answer.

Publish the same typed expression and procedure trees through Dhall/JSON. No closures, serialized continuations or author-supplied replay code.

## 6. Cheapest decisive experiment

Build one disposable interpreter for the five declarations above, loaded **exclusively from JSON**. Run a hit that Shield converts to a miss, a surviving hit reduced by Uncanny Dodge, and damage involving a concentrating creature and an expiring bond. Reverse installation, exercise both legal orders, and restart at every question.

Reject the contract if any scene needs a feature-name branch, loses earned damage, charges twice, changes the question after restart, or cannot express a legal ordering.

The next five breakers are **Counterspell** (nested interruption), **Feather Fall** (multiple targets), **Fire Shield** (earned retaliation), **Bless/Bane** (ordering), and **Nick** (attack entitlement).

## 7. Defer

Do not migrate production families, build a general scheduler, freeze an event catalogue, implement old-save compatibility, or build a full Surface compiler. First prove that published declarations can survive interruption, expiration and restart together.
