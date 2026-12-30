# Counterexamples where Concentration, Hit Points or an ending effect changes mid-step

What does the present Battle Runtime do when Concentration breaks, a creature
drops to 0 Hit Points or an effect ends while an action still has steps left?
Attack sequences mostly read the current battle. The first roll of a new
Concentration spell, the end of a turn, an area shared through Warding Bond and
a walk through Spike Growth do not.

Base: `5155aac409`. Layer: Battle Runtime, played through the host transaction
(`settleBattleRuntimeTransaction`). Quint and MCP play were not run. For the red
tests the expected results come from the SRD text quoted below. The red tests are in
[hunt-concentration-violations.test.ts](../../../../../../packages/battle-runtime/src/hunt-concentration-violations.test.ts).
No violation needs a save. Those marked "both" fail the same way when every
pause is saved and restored.

## Violations, the likeliest at a low-level table first

| #   | First level | Scene                                                                                                                     | The rule                                                | What Battle does                                                                 | Restore |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| 1   | 1           | A Bard whose Bane holds the Fighter casts Hideous Laughter on it (also Hold Person, Sleep, Faerie Fire, Phantasmal Force) | No 1d4 from the save: Bane ended as the casting started | The save question still subtracts Bane's 1d4                                     | both    |
| 2   | 3           | A Cleric under its own Bless casts Spiritual Weapon and attacks at once                                                   | No 1d4 on the attack                                    | The attack question still adds Bless's 1d4                                       | both    |
| 3   | 3           | A creature with 3 of 8 Hit Points walks 15 feet through Spike Growth, each die showing 2                                  | 4 damage after 5 feet: it drops there, dying            | One 6d4 roll for 12: it finishes the walk and dies outright                      | both    |
| 4   | 5           | Eldritch Blast's first beam hits a Warlock, whose Hellish Rebuke breaks the caster's Hex                                  | The second beam has no 1d6                              | Rebuke is offered after both beams, so the second beam deals Hex damage          | not run |
| 5   | 3           | A creature under Hideous Laughter also has Acid Arrow's later damage. Its end-of-turn save succeeds                       | The spell has ended: the acid asks for no save          | The acid asks for a second Wisdom save. Hit Points and conditions come out right | both    |
| 6   | 3           | An Orc at 5 Hit Points warded an ally. Burning Hands deals the shared 2, then its own 4                                   | Relentless Endurance is offered: 1 Hit Point            | No offer: 0 Hit Points                                                           | both    |
| 7   | 3           | A Druid walks 15 feet through its own Spike Growth and fails the first Concentration save                                 | 4 damage, then the spikes are gone                      | 12 damage and one save                                                           | both    |
| 8   | 3           | Two Acid Arrows deal 3 each to an Orc at 5 Hit Points as its turn ends                                                    | Relentless Endurance is offered: 1 Hit Point            | No offer: 0 Hit Points                                                           | both    |
| 9   | 3           | Two Acid Arrows burn a Cleric that concentrates on Bless. The first save fails                                            | One Concentration save                                  | A second save is asked for a Concentration that is gone. The result is right     | both    |

Violation 6 is fixed on `claude/1349-fix-area-damage-order`
([rules, expectations and result](../areas/one-roll-several-creatures.md)). The
table keeps what the base did.

Violations 5, 8 and 9 are fixed on `claude/1349-fix-turn-end-damage`
([expectations and result](turn-end-damage.md)). The table keeps what the base did.

The same cause gives violation 2 a second form: a Cleric that holds the Fighter
with Hold Person casts Spiritual Weapon, and the attack still has Advantage from
the Paralyzed condition that has ended (both).

### Rules text

- 1 and 2. `rules-glossary.md:455`: "You lose Concentration on an effect the
  moment you start casting a spell that requires Concentration or activate
  another effect that requires Concentration." No project assumption changes it.
  Three controls pass: another caster's Bane keeps its 1d4, Guiding Bolt, which
  needs no Concentration, keeps Bless's, and Vampiric Touch already loses the
  Advantage of its caster's Invisibility.
- 3 and 7. `spells.md:5145`: "When a creature moves into or within the area, it
  takes 2d4 Piercing damage for every 5 feet it travels." BEDR's
  [procedures](../../../procedures.md) already count a 15-foot push as three
  increments of 2d4. `playing-the-game.md`, "Massive Damage", then turns the
  joint 12 damage into a death that three separate 4s don't cause. The SRD does
  not say in so many words when each increment is dealt. Reading the whole walk
  as one damage would hurt a creature for feet it never travelled. Existing
  Spike Growth tests expect the joint roll, so a repair changes them.
- 4. `playing-the-game.md:697`: "a Reaction takes place immediately after its
     trigger unless the Reaction's description says otherwise." The cause is known:
     [#1659](https://github.com/dearlordylord/5e-quint/issues/1659) reports damage
     events held until Chromatic Orb's chain ends.
- 5. `spells.md:3190`: "On a successful save, the spell ends."
- 6 and 8. `character-origins.md:323`: "When you are reduced to 0 Hit Points but
  not killed outright, you can drop to 1 Hit Point instead." `spells.md:5880`
  gives the bond's caster "the same amount of damage" each time.
- 9. `rules-glossary.md:457`: the save is made "to maintain Concentration".

### Where the stale fact comes from

- 1 and 2: the casting reads its modifiers before the old Concentration ends.
  `spells-resolve-save-gates.ts` breaks it only after the save is answered.
- 3 and 7: `movement-procedures.ts` applies the whole walk first and then asks
  one roll for its full distance.
- 4: `spells-resolve-attack-sequence.ts` opens the after-damage window in
  `settleSpellAttackSequenceCast`, when every beam is done.
- 5, 8 and 9: `endTurnDamageOccurrences` in `turn-boundary-lifecycle.ts` projected
  every damage on the battle as it was before the turn's saves and damages. The
  damage was then applied in order, so only questions were wrong or missing. The
  fix removed the function.
- 6: `spells-resolve-save-gates.ts` asks about a drop to 0 on the state before any
  damage. `shared-damage-disposition.ts` states the intended rule: "a creature's
  own damage and what it shares can drop it to 0 only together". Dragon's Breath,
  the Explosive Rune and a moving Cloudkill already followed it. The test
  `own-and-shared-damage.test.ts` left Fireball and Ice Knife out of that check.

For 6 the table lists the ally first. With the Orc first the battle offers the
trait on the shared damage, and the result is right. For 8, Acid Arrow is
Instantaneous, so "Combining Spell Effects" does not merge the two.

## Seen, and not counted

- A concentrating creature that drops to 0 or is knocked out is still asked for
  a Concentration save, whose answer changes nothing. `rules-glossary.md:459` ends
  Concentration by itself. Existing tests expect the question, so it is a
  redundant question and not a wrong result. It happens often in play.
- Fireball on a concentrating caster and its Hideous Laughter target asked the
  target's Wisdom save after the caster lost Concentration. The fix of violation 6
  settles it: the save is asked if the target is damaged first.
- Hunter's Mark still adds its 1d6 when Ensnaring Strike is cast on the hit before
  the damage. Assumption A90 fixes what the damage step offers at the roll.
- The end of a turn asks saves before Acid Arrow's damage and does not let the
  turn's creature order them (`rules-glossary.md:1297`). No scene here showed a
  different outcome.

## Scenes that follow the rules

1. Scorching Ray against Shield of Faith: the ray after the failed save meets the lower AC, and a kept save keeps the higher one. The same with a restore at each pause.
2. Scorching Ray against Blur: Disadvantage goes with the broken Concentration.
3. Ice Knife's hit breaks Bless: the burst's save has no 1d4. A kept save keeps it.
4. Three Magic Missile darts on one creature ask one save on their sum.
5. A ray that drops a creature within 5 feet makes the next rays Critical Hits with Advantage, two Death Saving Throw failures each. Farther away they are neither.
6. An invisible caster's first ray has Advantage and the next don't.
7. The Disadvantage from an enemy within 5 feet goes when that enemy drops.
8. Eldritch Blast wakes a sleeper: only the first beam is an automatic Critical Hit.
9. Eldritch Blast on a laughing creature: the first beam's successful save removes the second beam's Disadvantage.
10. A ray that breaks the Concentration on an ally's Protection from Energy makes the next ray on the ally deal full damage.
11. A ray whose shared damage drops the Warding Bond's caster ends the ally's Resistance for the next ray.
12. A Readied Ray at the hit drops the bond's caster: the sword's damage, rolled later, is not halved.
13. Damage breaks the Concentration that holds a Readied Ray: no release is offered. A kept save offers it.
14. Readying a spell ends Bless.
15. Rebuke breaks a Sorcerer's own Haste in the middle of its attack: the lethargy starts at once and lasts to the end of its next turn.
16. Heroism and Searing Smite at one turn's start: the creature orders them, and losing Heroism first gives no Temporary Hit Points.
17. Temporary Hit Points that Heroism gave stay when the spell ends.
18. Damage that Temporary Hit Points absorb still asks for the save, on the full damage.
19. Massive Damage counts what is left after Temporary Hit Points: 25 damage on 10 Temporary and 5 Hit Points kills at a maximum of 9 and not at 20.
20. A Death Saving Throw and Searing Smite at one turn's start: both orders count right, and a third failure leaves no throw to ask.
21. Acid Arrow's later damage makes a Stable creature dying again, with one failure.
22. Ice Knife's hit drops a creature: its burst save fails automatically and adds one failure.
23. A Druid in its own Moonbeam loses the beam and takes the damage once.
24. Hold Person on two creatures lasts until the second one saves.
25. Vampiric Touch cast by an invisible Wizard rolls without Advantage: its own casting ended the Invisibility.

## Reproduce

`pnpm exec vitest run src/hunt-concentration-violations.test.ts` in
`packages/battle-runtime`. The tests are red on purpose: at the base 21
fail and the 6 control runs pass. With violations 5, 8 and 9 fixed 15 fail. The scenes that follow the rules were played once with the
same table and their questions read by hand. They are not kept as tests.

## Not covered

Healing or stabilising inside a Reaction window between two consequences,
Concentration spells readied and released (Hold Person is not offered as a Readied
spell), Monk and Wild Shape features, Multiattack, and any scene in Quint or MCP.
Pure Reaction order belongs to the neighbouring reactions hunt.
