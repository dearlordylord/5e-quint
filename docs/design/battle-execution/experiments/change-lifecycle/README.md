# What happens between damage and its consequences?

A Wizard with 3 Hit Points and 7 Temporary Hit Points takes 11 damage. The rules
leave them dying. The [shared Core](../ordered-hit/core.ts) kills them, because
nothing can happen before it subtracts Hit Points. [Fifteen of seventeen
sets](../composition-series/healing-and-duration/README.md) and [three movement
gaps](../composition-series/movement-and-control/README.md) trace back to that
and to two relatives. Other rules see only damage, and nobody decides the order
of things that happen together.

**Status.** A candidate contract with a prototype in [core.ts](core.ts) that
runs all seventeen sets. Everything here is **fixture Core**. Nothing ran in
Battle Runtime, Quint MBT or MCP, production stays native, and nobody has
reviewed the design or accepted it.

## The candidate

A rule is something a creature has, such as a trait, a spell on it or a readied
action. The world holds it from the moment it begins until it is over. There is
no other list of rules, so there is no registration order. This is all that Hold
Person's author writes.

```ts
export const holdPerson: Rule = {
  label: "Hold Person",
  concentration: true,
  gives: { condition: "incapacitated" },
  after: {
    turnEnd: (self) =>
      named("Hold Person save", function* () {
        if (!(yield* yesNo(`${self.on} Hold Person save fails?`)))
          yield* self.end();
      }),
  },
};
```

If the caster falls, the spell ends without a line about it here. If the caster
falls while the save is waiting, Core drops the save.

| An author can say   | Meaning                                                         | Example                                        |
| ------------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| `gives`             | True while it lasts                                             | Resistance, an AC of at least 17, no regaining |
| `ends`              | Over as soon as this is true, whatever changed                  | A grapple at more than 5 feet                  |
| `reduces`           | Takes something off damage before Resistance                    | Stone's Endurance                              |
| `instead`           | Replaces a drop to 0                                            | Relentless Endurance, Death Ward               |
| `after`, `watching` | What follows when something happens to its bearer, or to anyone | Burning at the start of a turn, a readied shot |
| `over`              | What its own end brings about                                   | The fall when Fly ends                         |

What can happen is a closed list in the SRD's words: damage, regaining, moving,
casting, a failed Death Saving Throw, an effect ending, a turn starting or
ending. A new one costs a line in that list and a call where it happens.

Every change goes through the same steps, and an author chooses none of them.

```text
damage   reductions → Resistance → Vulnerability → Temporary Hit Points
         → instead of 0? → write
any      end what is over, and what depended on it, until nothing changes
change   → the change's own other half (Prone on landing)
         → everything due: ask the table for the order if there are two
         → before each one, look again whether it is still due
```

Damage without extras is as short as before.

```ts
yield * applyDamage({ id: "fall", source: "fall", target, amount });
yield * damage({ label: "fall", target, dealt: { bludgeoning } });
```

## Two shapes compared

Both sketches are types only. Each has Relentless Endurance, Chill Touch and
Hold Person, then mistakes that compile.

**[Stages](sketch-stages.ts).** Core runs every change through named stages. A
rule is a record of functions, one per stage. The caller installs a list.

**[Lifetimes](sketch-lifetimes.ts).** The candidate above.

| Question                               | Stages                                                                                                                  | Lifetimes                                                                                                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| What must a rule author know?          | 11 stages and which one is right, the installed list, how to find their own effect, when to look again                  | The parts in the table above, and what can happen                                                                         |
| Where does Hold Person end?            | In the author's `settle`, in every way a caster can be incapacitated                                                    | Nowhere. The spell says it needs Concentration                                                                            |
| Who clears Chill Touch?                | The author, from a flag that cannot say whose turn counts                                                               | Core, when the time it began with has passed                                                                              |
| What does a grapple's author edit?     | Core gets a `moved` stage, every procedure that moves a creature announces it, and the author fills two stages          | One `ends`                                                                                                                |
| Can registration decide a result?      | Yes, wherever two rules fill one stage                                                                                  | No                                                                                                                        |
| Which mistakes still compile?          | Wrong stage, a stage that never sees the case, a misspelled effect, obsolete work, ending someone else's second casting | `ends` that forgets whose damage it was, an ending written as ordered work, a cost never paid. See [limits.ts](limits.ts) |
| Which of the seventeen can it express? | All, by reading. Six of them (4, 10, 12 to 15) only if Core also collects and orders what a stage returns               | All, as run below                                                                                                         |

The sketch had four parts. The prototype needed three more. `reduces` came from
Stone's Endurance, `watching` from readied actions and `over` from Fly. The
seventeen sets alone need only `watching`. They also never let a rule respond to
regaining, casting, a failed death save or an ending. Those have one set each
among this author's own. The prototype is about 1,080 lines against 489 in
`ordered-hit/core.ts`, which leaves all of this out and has the attack.

## Decision

**Lifetimes**, as a candidate for the shared Core. This was written before the
prototype ran.

The failures were about which function ran first, and lifetimes remove that
question for a rule author. "While you have the condition", "the spell ends if"
and "at the end of each of its turns" are already how the SRD states a rule.

Any of these would overturn it.

- A rule needs to act between two steps that Core treats as one, and the need is
  not another "instead" or "after". Stages would then be the honest shape.
- Consequences that outlive their source turn out to be common. Core drops an
  effect's pending work when the effect is over. [Fire
  Shield](../../../../assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did)
  needs the opposite.
- Two effects each end because the other does not. Asking `ends` after every
  change assumes that endings only cause more endings.
- An independent author given only the rule text and these types writes a rule
  that depends on another author's. Nobody has tried yet.

## Results

[plays.ts](plays.ts) and [movement-sets.ts](movement-sets.ts) read the starting
facts, questions, answers and results from the original files, which are
unchanged. The plays had to be rewritten, because the original ones call the old
Core.

| Suite                                                                               |                                                        As the SRD requires | Rule left out, still right | Rule removed, diverges | Order supplied |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------: | -------------------------: | ---------------------: | -------------: |
| [17 healing and duration sets](../composition-series/healing-and-duration/cases.ts) |                                                                   27 of 27 |                   14 of 14 |                 8 of 8 |         8 of 8 |
| [Movement and control rows](../composition-series/movement-and-control/scenes.ts)   | 13 of 13, two of them [amended](#a-frozen-answer-that-contradicts-the-srd) |                            |                        |         2 of 2 |
| [This author's sets](expectations.ts), frozen before the code                       |                                                                   18 of 18 |                            |                        |                |

On the old Core 5 of the first 27 passed.

The three movement rows that mattered most.

- A dropped grappler healed by a readied Cure Wounds ends Prone and without the
  captive in both registrations. Falling Unconscious ends the grapple before
  anyone responds.
- Repelling Blast ends the grapple whether the push or the damage comes first.
  The push only writes a position.
- A creature that lands is Prone before the guard's readied attack, because the
  fall carries that consequence itself.

**Order.** Each set is repeated with the world's effects in every arrangement
and its creatures reversed, 402 repeats in all. Questions and results never
change. Without the sort in `presented`, nine checks fail.

### Controls

`run.ts` removes 20 steps of Core one at a time. Each named set diverges where
[expectations.ts](expectations.ts) says. Those places were frozen before the code
existed, and 18 were right. In the other two the set diverged as intended and I
had guessed the next question wrongly. The guess is kept beside the correction.
`--matrix` lists every other set that notices.

### A frozen answer that contradicts the SRD

Two movement scenes let a guard hit an Unconscious creature from 5 feet away and
freeze a single damage die. "Any attack roll that hits you is a Critical Hit if
the attacker is within 5 feet of you" ([rules-glossary.md:1515](../../../../../.references/srd-5.2.1/rules-glossary.md#L1515)),
and `critical-on-dying` in the healing suite freezes two dice for the same facts.
I left the scenes alone. The run requires them to fail at exactly that question,
then repeats them with two dice, and Shield is never offered.

## Where the rules leave a choice

- **Concentration save and Reaction.** The healing suite froze them as
  simultaneous, so the table is asked. The movement author recommends the save
  first. The native Runtime also settles the save as part of the damage. I read
  that in [damage-apply.ts](../../../../../packages/battle-runtime/src/battle-reducer/damage-apply.ts)
  and did not run it. The text names no order. Save first is one move in
  `answersTo`, and it would change the frozen order questions of set 15.
- **Knocking out and Relentless Endurance.** "When you would reduce"
  ([rules-glossary.md:1004](../../../../../.references/srd-5.2.1/rules-glossary.md#L1004))
  comes before "when you are reduced"
  ([character-origins.md:323](../../../../../.references/srd-5.2.1/character-origins.md#L323)),
  so the attacker's mercy leaves the trait unused.
- **Aid ending.** Current Hit Points drop by 5 as well, which is the native
  reading. That can be a drop to 0, and here Relentless Endurance answers it. The
  native `applyHitPointMaximumIncreaseExpiration` offers no replacement there.
  Also read, not run.
- **How options are listed.** Oldest effect first, Reactions last. The frozen
  starts do not say whether Acid Arrow or Hold Person began first, so the plays
  choose. That changes the numbers in the question and nothing else.

## What it does not do

- A standing rule cannot leave work behind after it is over (Fire Shield, and
  [Holy Aura](../../../../assumptions/rolls-hits-and-reactions.md#a102-holy-auras-blinding-save-happens-whatever-the-hits-damage-does-to-the-spell)).
  A procedure can. The druid dragged through their own Spike Growth loses the
  spell, and the grappler still takes damage for the distance already covered.
- Two castings of one spell both apply. Suppressed effects do not exist.
- Damage to several creatures at once is several calls. The native Runtime asks
  for their order.
- Monsters that die at 0, a maximum reduced to 0, revival, first aid and ending
  Concentration by choice are missing.
- The Concentration save is supplied as "fails?", so Bane's die reaches only
  Hellish Rebuke's save.
- Saving was not tested. The world points at rule objects, and a real one would
  store a reference to published content. `readied` closes over its trigger,
  which would have to become data.

## What `ordered-hit/core.ts` would change

1. `World` gets `effects`, `next`, `active` and receipts instead of `losses`.
   `Creature` gets Temporary Hit Points, death saves, Stable and Concentration.
   `aura` becomes an effect.
2. `Rules.damageTaken` and the `rules` option of `run` go. So do the `damage`
   operation, `DamageApplication` and `damageResponses`. `run` gains `order`.
3. `applyDamage` becomes `damage`, `heal` becomes `regain`, and `update` splits
   into `begin`, `fallProne`, `place`, `spend` and `gainTemporaryHitPoints`.
4. `settle`, `inOrder`, `startTurn` and `endTurn` come over as they are.
5. In `resolveAttack`, `damageItem` ends in `damage(...)`. Its `afterDamage`
   consequences become `then`. `wouldHit` reads `armorClass`.
6. In `ordered-hit/rules.ts`, Hellish Rebuke moves to `after.damage`, Holy
   Aura's `damageTaken` disappears into `concentration: true`, and Shield becomes
   an effect that lasts until the caster's next turn. Its Reaction check moves to
   `offerReaction`.
7. `trial.ts`, `fires-burn.ts`, `pressure.ts`, `authority-trial.ts` and four
   files in `composition-series` call the old operations.

## What the attack side has to supply

Scope here begins once damage dice are typed damage.
[attack-stand-in.ts](attack-stand-in.ts) is a placeholder for the other half.

```ts
type FromTheAttack = (hit: {
  label: string; // for the table, not an identity
  source: Id;
  target: Id;
  dealt: Amounts; // one damage roll, after every die added or subtracted
  critical: boolean; // also when the target is Unconscious within 5 feet
  instead?: (drop: Drop) => Due<number | undefined>; // knocking out
  then?: (dealt: Dealt) => Procedure<void>; // riders inside the damage step
}) => Procedure<Dealt>; // returns after every response has finished
```

It can use `armorClass`, `offerReaction` and `inOrder`, and it adds its own
fields to `Gives`. `rollDamage` is here only because Hellish Rebuke needs Ray of
Enfeeblement. It belongs with the attack's damage roll, which must subtract once
per roll and not once per source.

## Reproduce

```sh
dir=docs/design/battle-execution/experiments/change-lifecycle
pnpm exec tsx "$dir/run.ts"            # add --matrix, or --only bane-rebuke
"$dir/check-types.sh"
```
