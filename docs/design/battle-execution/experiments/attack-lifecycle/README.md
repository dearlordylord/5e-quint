# What must a shared attack ask its rules?

At each step of an attack, Core states one fact and every rule answers with a
value. Core then decides who goes first, asks the table, collects costs and runs
the effects. With eight such steps the prototype plays all 17
[mastery and miss sets](../composition-series/mastery-and-miss/README.md),
including the ten scenes that stop the present Core. No expected value changed.

This is fixture evidence. It says nothing about native Runtime, Quint
model-based testing (MBT) or public MCP play. The author also judged the results,
and nobody else has reviewed them. The choice of contract is a proposal.

```sh
pnpm exec tsx docs/design/battle-execution/experiments/attack-lifecycle/run.ts
pnpm exec tsx docs/design/battle-execution/experiments/attack-lifecycle/controls.ts
pnpm exec tsx docs/design/battle-execution/experiments/attack-lifecycle/rule-size.ts
```

The first two exit 1 on a difference that is not recorded.

## What does a rule author write?

A rule fills only the steps its text mentions. Every step has the same form,
`fact => world => answer`.

| Step       | Core states                             | A rule can answer with                                                                    |
| ---------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `modifier` | An attack is about to be rolled         | Advantage or Disadvantage, a die to add or subtract, or forgoing Advantage for something  |
| `rolled`   | These dice were just rolled             | A reroll                                                                                  |
| `contest`  | The attack now hits, or now misses      | A use that changes the roll or the world                                                  |
| `hit`      | The attack hit, and that is final       | A change, a use with its own place in the order, a part of the damage, or an extra attack |
| `miss`     | The attack missed, and that is final    | A use                                                                                     |
| `damaged`  | A creature took damage                  | A change or a use                                                                         |
| `did`      | A creature rolled, cast or dealt damage | A change                                                                                  |
| `defense`  | This creature is about to take damage   | Resistance                                                                                |

A use states what the rule text states. `may` is "you can" and names the creature
that decides. `cost` is its Reaction, Bonus Action or slot. Without `may` the
thing must happen.

```ts
export const shield: Rules = {
  contest:
    ({ hits, attack: { target } }) =>
    () =>
      hits
        ? {
            name: "Shield",
            may: target,
            cost: ["reaction", "slot"],
            *effect() {
              yield* set(target, ({ ac }) => ({ ac: ac + 5 }));
            },
          }
        : undefined,
};
```

The answer is a query, so it cannot ask, roll or change anything. Core has every
answer before it asks the first question. That is why registration order cannot
decide who responds. [rules.ts](rules.ts) has the other rules, and
[attack.ts](attack.ts) has the contract and the procedures.

## Which order does Core follow?

- **An answer to `hit` is fixed at the hit.** Hunter's Mark keeps its die after
  the Ranger loses Concentration, as
  [ruling A90](../../../../assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step)
  asks. Whether to take a use, and whether its cost can still be paid, is decided
  when its turn comes.
- **An extra attack follows the damage.** Its rule returns the attack instead of
  making it, so Core knows its place without a phase number
  ([ruling A88](../../../../assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes)).
  Core asks for an order only if more than one is legal.
- **A Reaction to damage comes after what the damage requires.** Core reads this
  from `cost`. The SRD says "a Reaction takes place immediately after its trigger"
  ([playing-the-game.md](../../../../../.references/srd-5.2.1/playing-the-game.md#L697)).
  I read the Concentration save as part of taking damage. The SRD does not say so
  directly.
- **Otherwise the creature whose turn it is chooses**
  ([rules-glossary.md](../../../../../.references/srd-5.2.1/rules-glossary.md#L1297)).
- **A change that asks nothing happens at once.** If two changes at one moment
  give different worlds in different orders, Core stops with an error.
- **A new outcome opens `contest` again.** Shield makes a hit miss, and then a
  Bardic Inspiration die may be offered.

Lists of equal answers are sorted by their shown name so that the table sees the
same list every time. No rule reads the position. Between two damage choices, or
two offers to reroll, no die falls, and declining one leaves the other open.

## Why not let each rule run beside the attack?

The other shape makes a rule a [script](shapes/scripts.ts) that waits for the
steps it needs. Hunter's Mark is `until("hit")`, a check, `until("damage")`, a die.

| Question                            | Answers (chosen)                                                              | Scripts                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| What does an author meet?           | One form, eight step names, `may`, `cost`, four answers                       | `until`, step names, and what may be done between two waits                          |
| What must a second author edit?     | Nothing if the step exists. Otherwise the table of steps and one call in Core | The same                                                                             |
| Which illegal use still compiles?   | Three kinds, listed below                                                     | The same three, and asking between waits, waiting for a past step or never waiting   |
| Who goes first?                     | Core decides after it has every answer                                        | The script that was registered first. The sketch prints both orders of two questions |
| How does a fact of the hit survive? | Core keeps the answer                                                         | A local variable                                                                     |

Scripts are shorter for a rule that spans steps, such as Brutal Strike. The choice
between two waits is what makes them pleasant, and it is where registration order
leaks into play. TypeScript gives a generator one type for everything it yields,
so types cannot allow the question at one step and refuse it at another.

How each shape expresses the ten scenes. The scripts column is a reading of the
sketch, not a run.

| Scene                                  | Answers                           | Scripts                                            |
| -------------------------------------- | --------------------------------- | -------------------------------------------------- |
| Graze, Concentration, Rebuke           | `cost` puts Rebuke after the save | Needs a separate wait for Reactions                |
| Sacred Flame, Bane, Concentration      | The same                          | The same                                           |
| Cleave after damage                    | The rule returns an attack        | Wait for damage, then attack. Core cannot order it |
| Topple, Ray, Hunter's Mark             | The answer at the hit is kept     | A local variable keeps it                          |
| Vex, Sap, Nick                         | `spent` on the modifier           | Wait for the roll, then spend                      |
| Bless, Bane, Heroic Inspiration        | `adds`, `subtracts`, `rolled`     | Needs a way to answer each die                     |
| Sanctuary, Shield                      | `did`                             | Needs a script that belongs to no attack           |
| Savage Attacker, Great Weapon Fighting | Two damage answers                | Needs the same two answers                         |
| Natural 20, Shield                     | Core keeps the natural d20        | The same                                           |
| Hunter's Mark, Rage                    | A damage type and `defense`       | The same                                           |

**What would overturn the choice.** One of these at levels 1 to 5 is enough.

- A rule whose answer at a step depends on what another rule at the same step did,
  outside `contest`.
- A rule that must pass values across three or more steps through the world.
- A lawful pair of rules that Core reports as conflicting changes.

## What ran?

Expected questions, Hit Points and costs come from three places. The frozen
mastery sets are imported unchanged. The
[composition series](https://github.com/dearlordylord/5e-quint/blob/8d2e048170bd3a68b003fb2ba5a084d008a248d0/docs/design/battle-execution/experiments/composition-series/scenarios.ts) computes its own for the
older rules. [expectations.ts](expectations.ts) adds 14 scenes, committed at
`8d2e048170` before the prototype existed.

| Scenes                                                              | Result                                                                                                                            |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 17 mastery sets, 42 cases                                           | All 17 scenes pass. The six cases with a rule removed differ where they did before. Playing Rebuke before the save is now refused |
| Damage, Topple and Holy Aura                                        | All six orders, with the aura kept or ended. The save survives the aura                                                           |
| Brutal Strike, Topple, Shield, Rebuke, readied Ray nested in Topple | 96 variants                                                                                                                       |
| Fire's Burn, Sneak Attack, Trip, Shield, Rebuke, readied Ray        | 192 variants                                                                                                                      |
| Holy Aura, Rebuke                                                   | Both outcomes of the Concentration save                                                                                           |
| 14 added scenes                                                     | Pass. They cover Bardic Inspiration, Cutting Words, two Reactions to one damage, Warding Bond and a natural 1                     |

The variants repeat known combinations with other answers. They are not new
interactions. New ones in this fixture are Shield with Bardic Inspiration, Shield
with Cutting Words, Rebuke with a Ray readied for the same damage, and Warding
Bond with two Concentration saves. "Second die" is synthetic.

Every scene also ran with the table's rules in each registration order, and all
orders gave the same play. The rules an attack brings were permuted only in the
composition series.

**First failure.** `run.ts` asked "swing Bless d4" where the frozen set expects
Heroic Inspiration on the d20. That set's world does not say that the attacker
has Heroic Inspiration. The play now supplies it, and the expectation stands.

## Does each step earn its place?

[controls.ts](controls.ts) takes 18 pieces out of the prototype, one at a time,
and reruns everything. Each removal makes its named scene differ at the named
question. For example, asking Hunter's Mark again when damage is rolled ends the
Topple scene without "swing damage Hunter's Mark".

[misuse.ts](shapes/misuse.ts) holds five wrong rules that TypeScript refuses, among
them an answer that asks a question and a cost that nobody can decline. Three
wrong rules still compile.

- An effect that uses an Armor Class read before the question.
- An extra attack made inside an ordinary effect. It can then come before damage.
- A question inside something that must happen.

[rule-size.ts](rule-size.ts) counts tokens against the present fixture.

| Rule           | Before | After |
| -------------- | -----: | ----: |
| Shield         |    102 |    79 |
| Brutal Strike  |    153 |   152 |
| Topple         |    126 |    73 |
| Hellish Rebuke |    206 |   152 |
| Holy Aura      |    175 |   169 |
| Sneak Attack   |    116 |    99 |

Concentration grew from 100 to 147 because it now also ends at 0 Hit Points and
checks that the same spell is still active. Savage Attacker grew from 69 to 81 and
now works.

## What is still missing?

- **Reducing a hit's damage as a Reaction.** Uncanny Dodge and Stone's Endurance
  have no answer to give. This is the next case to try.
- **After the whole set or the whole attack.** Slow and Hill's Tumble come after
  the ordered set (A88, A199), and Fire Shield after the attack (A112).
- **The creature whose turn it is.** The fixture world has no such fact, so an
  order question does not name who answers it.
- **Choosing a target.** Sanctuary's save is still asked by the caller, as before.
- **A readied response to a failed save.** Topple receives it as an argument. Core
  does not find it.
- **Saves.** Only attack and damage dice go through `rolled`. Bane on a save is
  still written into the Rebuke scene.
- **Smaller answers.** There is no fixed bonus to a roll, no reroll limited to a
  1, no automatic Critical Hit, no Vulnerability and no Immunity.
- **Three or more changes at one moment.** Core compares only the listed order with
  its reverse.
- **Two answers with the same shown name.** Their order in a list falls back to
  registration.

## What would have to change?

Nothing here is applied. [kernel.ts](kernel.ts) is a proposed replacement for
[Runtime's ordered-hit.ts](https://github.com/dearlordylord/5e-quint/blob/8d2e048170bd3a68b003fb2ba5a084d008a248d0/packages/battle-runtime/src/ordered-hit.ts),
and the prototype runs on it.

1. **Runtime `ordered-hit.ts`.** Replace `defend(roll)` with
   `contest(roll, hits)`, which returns a roll or nothing, and repeat it until it
   returns nothing. Add the optional `follows` to `OrderedHitItem`. Pass `order` a
   check for legal orders, and skip the question if only one order is legal.
   Keep `isOrderedHitItemOrder`.
2. **Its other caller,
   [candidate-ray.ts](https://github.com/dearlordylord/5e-quint/blob/8d2e048170bd3a68b003fb2ba5a084d008a248d0/packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts).**
   Turn `defend` into a `contest` that returns nothing on a miss or once its
   defense window has closed. `items`, `order` and `miss` stay. I have not compiled
   or run this edit.
3. **Fixture `ordered-hit/core.ts`, `Rules`.** Replace the seven fields with the
   eight steps. `rollSources` and `forgoAdvantage` become `modifier`, `defend`
   becomes `contest`, `damageTaken` becomes `damaged`, and `offer`, `damage` and
   `damageDieCost` become `hit`.
4. **Fixture `resolveAttack`.** Drop the `rules` argument. `run` supplies the
   table's rules, and `Attack` gets `rules` for its weapon and features. Keep the
   natural d20 and the chosen Brutal Strike with the roll.
5. **Fixture `DamageApplication`.** Take damage parts with types, apply `defense`,
   and replace the walk over `damageTaken` with the order above. Its checks on Hit
   Points, repeated damage and death stay. The prototype uses them unchanged.
6. **Fixture `update`.** Return a `Change` that Core can preview, so that it can
   detect a conflict.
7. **Callers.** Rewrite `rules.ts` and the three files with one rule each. Move the
   scenes over, then delete the old fields. The composition series builds its
   expected questions from registration order for Rebuke with Holy Aura and for
   Fire's Burn with Sneak Attack. Those two expectations need one fixed order.
