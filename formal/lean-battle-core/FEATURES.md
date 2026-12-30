# Features: reference

A feature is one new file in `Dnd/Features/`. It holds data. The interpreter runs the data, and every
global theorem already covers it. **`PORTING.md` says how to add one**: files, registration, one worked
example per shape, the oracle, and what to do when a word is missing. This file is the reference for the
data types, for what `RuleSet.WF` demands and for the lemmas.

## The data types

They are in `Dnd/Core.lean`, each with a comment.

**`ActionSpec`**: `id`, `magic`, `requires`, `cost`, `targeting`, `targetRequires`, `attack`, `announces`,
`concentration`, `shared`, `body`.
* `cost.budget` spends `actions`, `bonusActions`, `reactions`, `attacksLeft` or
  `movement`. `cost.resource` spends uses of one resource. `cost.marks` makes it possible only once in
  a turn or round.
* `targeting` is `.self` or `.creatures max (others := true)`. The body runs once per target. The dying
  can be targets, the dead cannot. `targetRequires` asks for a creature type, a size, a condition.
* `attack := some n` makes it attack number `n` of the stat block, else the input chooses.
* `concentration := true` ends the actor's previous concentration first. Also set
  `concentration := true` on the effect.
* `shared := [packet, …]` rolls damage once for all targets before the bodies run.
  Each body then uses `saveDamage`. See `Dnd/Features/Fireball.lean`.
* `magic` is `.mundane`, `.cantrip` or `.spell level`, without a default. A spell fires `.casts` once,
  before anything else. Its slot is spent when the answers to it are given.
* `announces := some tag` fires `.announced tag` before the body.

**`ReactionSpec`**: as above, plus `trigger`, `role`, `sourceRequires`, `aim`,
`forced`. A forced reaction is not offered and costs nothing. Its body just runs.

The triggers `.turnStarts` and `.turnEnds` fire once per turn, with the creature whose
turn it is as source and target. With `onBehalf := some effectId` the body's source is
whoever caused that effect on the reactor, so a repeated save meets the caster's DC.
`Dnd/Features/HoldPerson.lean` uses both. Start triggers do not fire in the very first
turn of a battle. When a dying creature's turn starts, others that are up may react, after its
Death Saving Throw. Its own start triggers are lost, also if it rolls a 20 and gets up. The Stable
and the dead have no turn.

**`Op`**, the operations of a body:

| Op | Needs dice | Meaning |
|---|---|---|
| `attackRoll via` | d20 | source attacks target; fires `attackHit` or `attackMissed` |
| `saveRoll ability dc` | d20 | target saves |
| `test who ways against` | d20 | a save or an ability check in one of these ways, against a DC or the total of the test before |
| `escape tag` | d20 | source tests to end an effect on itself, as that effect says |
| `damage packets (half)` | dice, one sum per packet | target takes one blow; fires `damaged` once |
| `saveDamage ability dc (half)` | d20 | target saves against the shared roll and takes all of it, or half; fires `damaged` |
| `heal dice bonus` | dice | target regains Hit Points |
| `applyEffect kind subject` | no | starts an effect |
| `endConcentration subject` | no | ends all that the subject concentrates on |
| `endEffect (.kind id) subject`, `endEffect (.condition tag) subject` | no | ends these effects of the subject |
| `cancel` | no | the interrupted action ends, only for reactions to `.casts` |
| `mark mark subject` | no | notes that this creature has had something in this turn or round, see `Requirement.unmarked` |
| `gain counter amount` | no | source gains actions, attacks, movement, …; `gain .attack .multiattack` owes the attacks of its Multiattack |
| `summon sheet bond` | no | a creature joins the source's team and acts right after the current turn. It leaves when the source's Concentration on `bond` ends |
| `dismiss` | no | the target leaves, if the source summoned it |
| `transform shape` | no | source gets this stat block, Hit Points included. Its own comes back at 0 Hit Points |
| `revert` | no | source takes its own stat block back |
| `deathSave` | d20 | used by the interpreter at the start of a dying creature's turn |
| `land` | empty | used by the interpreter: damage that waited for answers to a failed save |
| `recharge mark` | d6 | used by the interpreter at the start of a turn, for each mark that has to recharge |

`guard` is `.always`, `.hit`, `.hitUpTo size`, `.miss`, `.saved` or `.notSaved`.

**`EffectKind`**: `id`, `contribution`, `expiry`, `endsOn`, `concentration`.
* `expiry := .startOfSource 1` is "until the start of your next turn".
  `.endOfSource 2`, applied on your own turn, is "until the end of your next turn".
* `renewsOn := [.engages]` starts the duration afresh when the bearer attacks an enemy,
  or makes one save, in the source's own turn. `resistances` gives Resistance.
* `conditions := [.poisoned]` imposes conditions, see `Dnd/Conditions.lean`. `resistances`,
  `immunities` and `conditionImmunities` protect the bearer.
* `.startOfBearer n`, `.endOfBearer n` count the bearer's turns, `.endOfTurn` ends with the current one.
* `markRiders` adds packets to the source's attacks against the bearer, `riders` to the bearer's own.
  `markModes` and `othersModes` give modes between source and bearer. `contribution.strike` adds it to the bearer's own attacks: `bonus` by the
  attack's ability, and `dice`, which a Critical Hit doubles, both to the first packet. Only the first
  blow after an attack roll gets extras.
* `bars := Counter.incapacitated` keeps the bearer from paying with Actions, Bonus Actions,
  Reactions and owed attacks. Other lists work too, such as `[.movement]` for Speed 0.
  An effect that bars at least the four also ends the bearer's Concentration and
  whatever has `.incapacitated` in `endsOn`.
* `endsOn := [.attacked]` ends the effect after the next attack roll against its
  bearer. The other moments are `.attacks`, `.damaged`,
  `.downed`, `.incapacitated` and `.engages`.
* Extra dice are `Span.plus 1 4` for +1d4 and `Span.minus 1 4` for −1d4.

**`Passive`**: a contribution, riders, extra attacks or a Multiattack for every creature with a feature.

## What `RuleSet.WF` demands

* Every action has a price. A spell costs something besides its slot. An offered answer costs a Reaction,
  unless it is about somebody's own roll (`role := .source`, or `trigger := .saveFailed`).
* A rule gains only counters of a lower rank than its price. The order is resource,
  action, Bonus Action, everything else.
* An answer without a price contains no `gain`, and only operations below the level of its trigger:
  `saveRoll` after `.damaged`, also `damage` after a hit, a miss or a casting, also `attackRoll` when a turn starts
  or ends or something is announced. After `.saveFailed` nothing that rolls.
* Dice have at least one side, and `flat` counts at least one die.
* Guards refer to a roll earlier in the same body.
* `summon` needs a price in a resource. The creature is up and has no resources, and `bond`
  has `expiry := .never` and no `endsOn`.
* A forced reaction to `.turnStarts` does not summon, dismiss, change shape, end Concentration
  or incapacitate.
* An action that costs a legendary use requires `.othersTurn`.
* Ids are unique, and every applied effect is listed in `effects`.

If `by decide` fails, split the goal to find the clause:
`example : reaction.WF := by decide`.

## Lemmas

A port does not need any. If you write one, state what the SRD promises, for any `rs` and any other
effects. These lemmas of `Dnd/Rules.lean` do most of the work:

| Topic | Lemma |
|---|---|
| Disadvantage from an effect on the target | `attackMode_hampered` |
| Any set of Advantage and Disadvantage sources | `attack_modes_combine`, `save_modes_combine` |
| Result of an attack roll or save | `attack_outcome`, `save_outcome` |
| What a new effect adds | `contribution_gainEffect`, `ac_gainEffect` |
| End at the start of the source's turn | `passTurn_expires` |
| End after an attack roll | `attack_uses_up` |
| Concentration | `launch_drops_concentration`, `damage_drops_concentration` |
| Damage dice and amount | `need_damage`, `damage_applied`, `extraDamage_bonus`, `extraDamage_dice`, `adjust_once`, `blowDamage_cons` |
| Renewed durations | `engage_renews`, `attack_engages`, `save_engages` |
| Conditions that bar acting | `barred_iff`, `incapacitated_refused`, `incapacitated_no_reaction`, `incapacitated_ends` |
| Who may react, and that it costs a Reaction | `mayReact_iff`, `reaction_spent` |
| Casting and cancelling | `launch_stack`, `enemy_iff`, `unwind_cancel`, `unwind_not_cancelled` |
| Starts and ends of turns | `turnFrames_mem`, `causer_eq`, `endTurn_waits`, `endTurn_passes`, `nextTurn_waits` |
| What was paid | `pay_exact`, `launch_paid` |
| One roll for several targets | `launch_shared`, `volley_rolls_once`, `saveDamage_applied` |
| A failed guard | `need_guarded` |

`Dnd/Library.lean` has the lemmas for whole proofs. Use them before you unfold anything:

| Topic | Lemma |
|---|---|
| One effect among any others | `contribution_erase`, `attackMode_without`, `saveMode_without` |
| Advantage and Disadvantage | `attackMode_favoured`, `attackMode_cancels`, `saveMode_favoured`, `saveMode_cancels` |
| Ends of turns | `passTurn_ends`, `passTurn_waits`, `passTurn_stays`, `passTurn_fresh`, `passTurn_budget` |
| Can it be paid | `canPay_iff` with `free_of_only (by decide)` |
| An action as one step | `act_automatic` (needs no dice), `act_asks` (stops at the first dice) |
| Taking a reaction | `offered`, `react_asks` |
| Who is offered what | `mem_spawn`, `spawn_alone` |
| A property of a creature through a whole turn | `Keeps`, `step_keeps`, `run_keeps` |
| Budgets and Reactions in a turn | `counter_falls`, `spent_until_turn`, `reactions_bounded` |
| The actor falls in its own turn | `downed_loses_turn` |
| Who is in the battle | `summon_adds`, `join_acts_next`, `bound_leaves`, `gone_for_good`, `roster_bounded` (`Dnd/Roster.lean`, `Dnd/Run.lean`) |
| Dying | `Creature.deathSave_outcome`, `dying_turn`, `hurt_dying` (`Dnd/Dying.lean`) |
| Facts, blows, conditions, marks, owed attacks | `Dnd/Laws.lean` |
| Another shape | `Creature.hurt_cases`, `Creature.hurt_of_alive`, `hurt_pool`, `shape_breaks` (`Dnd/Shape.lean`) |

Rules that keep a feature proof alive when the interpreter changes:

1. Do not match on `Frame` or `Op`, and do not unfold `need`, `resolve`, `runAuto`,
   `unwind`, `settle`, `launch` or `eligible`. If a lemma is missing, add it to the library.
2. Build `CanPay` and `MayReact` with named fields and read them by name. New conditions have
   defaults that prove themselves. Do not use `⟨_, _, …⟩` or `.2.2.1` on them.
3. Do not write a register record out. Say what its fields are (`attack_recorded`).

Do not prove readiness, progress, termination or framing again. `step_ready`,
`progress`, `step_fuel` and `step_evolves` already hold for your rules.

## Scenarios

One input per line. The roster is 0 Fighter, 1 Cleric, 2 Goblin Warrior,
3 Skeleton, and they act in the order 0, 3, 2, 1.

| Line | Meaning |
|---|---|
| `grant 1 shield` | top of the file only: applies an entry of `grants` to creature 1 |
| `attack 3`, `dodge` | an action verb and its targets |
| `shield`, `decline` | answer an offer |
| `d20 12` | one d20 |
| `d20 12 7` | two d20s, when the Hole says advantage or disadvantage |
| `d20 12 +3` | with the total of the extra dice |
| `dice 9 3` | sum of the damage or healing dice, one for each packet |
| `attack 3:far:half-cover`, `#1` | facts about a target, and the number of the attack |
| `end` | end the turn |

Write the expected results by hand before you compare them with
`.lake/build/bin/battle < scenarios/name.txt`.

