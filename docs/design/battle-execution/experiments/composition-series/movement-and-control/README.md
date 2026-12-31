# Where does an unfinished move break the shared Core?

A grappler drags a captive past a guard. The guard's Opportunity Attack drops
the grappler to 0 HP, and a cleric's readied Cure Wounds brings the grappler
back. Is the captive free? The rules say yes. The fixture Core says yes or no
depending on which rule was registered first, and it asks nobody.

This experiment looks for lawful combinations of movement, forced movement,
control and areas that the Core cannot express. Eleven mechanic sets pass and
five fail. The failures come from four gaps, ranked below.

## What was run

The Core is [`ordered-hit/core.ts`](../../ordered-hit/core.ts), unchanged, at
`5155aac409`. Its attacks call Battle Runtime's
[`resolveOrderedHit`](https://github.com/dearlordylord/5e-quint/blob/5155aac409cfbcef955189422829d5b5f22e28ce/packages/battle-runtime/src/ordered-hit.ts).
The Core has no position, Speed, area, grapple, fall, saving throw or turn end.
[`movement.ts`](movement.ts) supplies those as a fixture and writes every change
through operations the Core exports. A pass therefore says that ordinary nested
calls can carry the combination. It does not say that the Core knows movement.
Nothing here ran through Battle Runtime's movement procedures, Quint MBT or MCP.

Questions, answers, HP, positions, movement costs and the first difference of
every control and failure were written before the first run. They are in
[`scenes.ts`](scenes.ts), committed at `bf0d95169b`. The Cure Wounds pair, the check that writes Prone first and the
hit without Shield were added after that run, each with its prediction. Every prediction held.

## Sets

Every scene uses the fixture Core. "Hit" marks scenes that also run
`resolveOrderedHit`. Each control removes the one rule named and was seen to
fail at the predicted point.

| Set                                                                              | Lowest level | Layer             | First failure or pass                                                                                                                | Control: rule removed, what changed                                           | Missing concept                     |
| -------------------------------------------------------------------------------- | -----------: | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ----------------------------------- |
| Grapple drag, Opportunity Attack, Unconscious, readied Cure Wounds               |            1 | Fixture Core, hit | **Fails** when Cure Wounds is registered before Unconscious. The grappler is never Prone, keeps the captive and drags on.            | Registered after Unconscious, it passes.                                      | 1. Order of damage consequences     |
| Spike Growth, Concentration, Web, Restrained, readied Ray                        |            3 | Fixture Core, hit | **Fails.** Two registrations give two results: the runner ends at 14 HP with Speed 20, or at 18 HP with Speed 30.                    | The two registrations are each other's control.                               | 1. Order of damage consequences     |
| Repelling Blast on a grappler who is dragging                                    |            2 | Fixture Core, hit | **Fails** when the player takes damage before the push. The two end 10 feet apart and still grappled.                                | Push first passes, because damage then happens to run the grapple rule.       | 2. Consequences of a state change   |
| Falling, Prone, readied melee attack. Also reached by Thunderwave off a ledge    |            1 | Fixture Core, hit | **Fails.** The guard rolls one d20. The target has landed Prone, so the guard should have Advantage.                                 | Prone written before the damage passes.                                       | 3. Damage that owns a consequence   |
| Spike Growth, Unconscious, readied attack, Shield                                |            3 | Fixture Core, hit | **Fails.** The Unconscious runner is offered Shield.                                                                                 | Without Shield registered, the same hit goes straight to damage.              | 4. One test for taking a Reaction   |
| Grapple drag, Spike Growth, Unconscious, Opportunity Attack                      |            3 | Fixture Core      | Pass, interrupts. The grappler drops after 5 feet and the captive walks away without an Opportunity Attack.                          | Incapacitated ends a grapple: the captive cannot move.                        | None in this order                  |
| Grapple drag, Spike Growth, the captive's Concentration                          |            3 | Fixture Core      | Pass, interrupts. The captive's lost Concentration ends the spikes. The grappler still takes damage for the 5 feet already traveled. | Damage owed for distance traveled: the grappler's roll disappears.            | None                                |
| Thunderwave, Spike Growth, Hellish Rebuke, Concentration                         |            3 | Fixture Core      | Pass, interrupts. Rebuke ends the spikes after 5 of the 10 feet pushed.                                                              | Forced movement does not provoke: the guard is offered an Opportunity Attack. | None                                |
| Opportunity Attack that grapples, Misty Step                                     |            3 | Fixture Core      | Pass, interrupts. Speed 0 stops the move. After the teleport the mover spends the remaining 25 feet.                                 | Distance ends a grapple: the mover stays at Speed 0.                          | 2, supplied by the fixture          |
| Dash, readied Ray, Grease, standing up                                           |            1 | Fixture Core, hit | Pass, interrupts. Standing costs 10 feet after the Ray, and 50 feet are available.                                                   | Ray reduces Speed: standing costs 15 and the mover gets 5 feet farther.       | None                                |
| Opportunity Attack that shoves, Web, escape                                      |            3 | Fixture Core      | Pass, interrupts. The mover is Restrained off the planned path, breaks free and moves on.                                            | Web saves once per turn: re-entering asks for a second save.                  | None                                |
| Command (Flee), Dash, Opportunity Attack, Spike Growth, readied Ray, Unconscious |            3 | Fixture Core, hit | Pass, interrupts. The runner drops on the third step with 25 of 50 feet spent.                                                       | Unconscious has Speed 0: the runner takes a fourth step.                      | None                                |
| Web and Grease from two casters, entered in one step                             |            3 | Fixture Core      | Pass, interrupts. The mover's player takes Web first, so the Grease save has Disadvantage.                                           | Restrained has Disadvantage on Dexterity saves: the prompt changes.           | Order question exists only for hits |
| Two overlapping Spike Growths, Hellish Rebuke, Concentration                     |            3 | Fixture Core      | Pass, interrupts. Only the newer one deals damage. When it ends, the older one takes over on the next step.                          | Castings of one spell do not combine: two damage entries appear.              | None                                |
| Fly, readied Ray, Concentration, falling                                         |            5 | Fixture Core, hit | Pass, interrupts. The flier lands Prone with no movement left to stand.                                                              | A new speed subtracts distance already moved: the flier stands and walks on.  | None                                |
| Entangle, Restrained, Grapple drag, Opportunity Attack                           |            1 | Fixture Core      | Pass. Dragged out of the plants, the captive is still Restrained and must break free.                                                | Entangle restrains outside its area: no check is asked.                       | None                                |

A sixth failing scene, a readied attack registered before Unconscious, has the
same cause as the first row. It is a shorter replay, not another gap.

## The most valuable failures

### 1. Registration order decides who acts first after damage

The Core runs every `damageTaken` rule in the order it was registered. That one
list holds the condition a creature gets at 0 HP, its Concentration save and
other creatures' Reactions.

Shortest replay, all level 1 mechanics. The grappler has 3 HP and is treated as
a character. The guard's Opportunity Attack is accepted, rolls 15 and deals 5
damage. The cleric accepts and rolls 3 and 2, healing 7.

| Registered first | Grappler after the hit                           | Captive |
| ---------------- | ------------------------------------------------ | ------- |
| Unconscious      | 7 HP, Prone, has not moved                       | Free    |
| Cure Wounds      | 7 HP, standing, finishes the step, spent 10 feet | Dragged |

The text decides this one. "If you reach 0 Hit Points and don't die instantly,
you have the Unconscious condition" ([playing-the-game.md:1229][zero]).
"The condition also ends if the grappler has the Incapacitated condition"
([rules-glossary.md:842][grapple]). "When this condition ends, you remain Prone"
([rules-glossary.md:1507][unconscious]). A readied Reaction comes "right after
the trigger finishes" ([rules-glossary.md:1206][ready]). Computing Unconscious
from 0 HP on demand would not help, since healing hides the 0 and the grapple
has to end for good.

For the Concentration save and the readied Ray the text is less direct. Either
the save belongs to the trigger and comes first, or the two are simultaneous and
"the person at the game table—player or GM—whose turn it is decides the order"
([rules-glossary.md:1297][simultaneous]). I recommend the first reading. Neither
one lets the program choose silently.

**Missing concept.** Damage needs to settle in stages: conditions that follow at
once, then other mandatory consequences in an order the table can choose, then
Reactions. Registering state rules first passes today, but nothing checks it.

### 2. Only damage can trigger a standing rule

A grapple ends "if the distance between the Grappled target and the grappler
exceeds the grapple's range" ([rules-glossary.md:842][grapple]). The author of
that rule can register it only on `damageTaken`. Repelling Blast hits the
grappler for 4 and pushes 10 feet. With the push first, the damage that follows
runs the rule and frees the captive. With damage first, the rule runs too early
and the grapple survives a 10-foot gap.

The Misty Step scene passes because `movement.ts` has a single procedure that
writes positions and checks grapples there. That is the fixture supplying the
missing piece. Incapacitated without damage, such as from Hold Person, has the
same problem by the same reasoning, but that was not run.

Battle Runtime records a related limit. Under [A204][a204], a Shove or
Thunderwave does not end the grapple between the pusher and the target, and
does not ask about a third creature's grapple.

**Missing concept.** A change of position or condition needs to be an event that
standing rules can respond to, whatever caused it.

### 3. Damage without a hit cannot carry its other half

"When the creature lands, it has the Prone condition unless it avoids taking any
damage from the fall" ([rules-glossary.md:800][falling]). An attack's damage rule
can attach an `afterDamage` consequence that runs before other creatures respond.
`applyDamage` cannot. Its responses finish before the caller regains control, so
the guard attacks a creature that has not yet become Prone.

This one has a workaround. The caller can write Prone before the damage when the
amount is above zero, and that passes. I read Prone as part of the landing, since
both happen "when the creature lands" and "at the end of the fall". The SRD does
not mention a Reaction between them. Thunderwave's push has the same shape: the
Core offers Hellish Rebuke after its damage and before its push. The text does
not settle that order, so it is not counted as a failure.

**Missing concept.** Non-hit damage needs the same owned consequences that an
attack has.

## Smaller finding

The `shield` rule in `rules.ts` checks for a Reaction and a slot. It does not
check for Incapacitated, although "You can't take any action, Bonus Action, or
Reaction" ([rules-glossary.md:927][incapacitated]). `hellishRebuke` checks HP on
its own. The Core has no shared test for whether a creature can take a Reaction.

## Limits and choices

- Table facts are supplied: sight, range, sizes, free hands and save outcomes.
  Spell slots of the initial casters and the Concentration that holds a readied
  spell are not tracked. The captive's own turn is supplied, because the Core
  has no operation that ends a turn.
- Dash keeps the 30 feet gained when it was taken, even after the Ray lowers
  Speed. The SRD says the increase "equals your Speed after applying any
  modifiers" ([rules-glossary.md:666][dash]) and is silent about later changes.
  Battle Runtime also stores the gained amount.
- Command (Flee) includes Dash as part of "the fastest available means".
- Not covered: Disengage, Frightened, Moonbeam, Cloud of Daggers (not in the
  SRD), Command's other options and Ready Movement.

## Reproduce

```sh
series=docs/design/battle-execution/experiments/composition-series
pnpm exec tsx "$series/movement-and-control/run.ts"
```

The command prints each result with its control. It exits nonzero if any scene,
control or recorded failure differs from the frozen prediction, so a Core repair
will make it fail until the prediction is updated.

[zero]: ../../../../../../.references/srd-5.2.1/playing-the-game.md#L1229
[grapple]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L842
[unconscious]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1507
[ready]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1206
[simultaneous]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L1297
[falling]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L800
[incapacitated]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L927
[dash]: ../../../../../../.references/srd-5.2.1/rules-glossary.md#L666
[a204]: ../../../../../assumptions/space-sight-movement-and-areas.md
