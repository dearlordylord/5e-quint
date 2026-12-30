# Counterexamples where one moment touches several creatures or several areas

What does the present Battle Runtime do when one effect hurts several creatures,
or two areas act on one creature at the same moment, and what becomes of one
changes the rest? One list of creatures with one roll mostly comes out right.
The breaks are at the edges: a turn that ends in two areas, a familiar that
leaves the battle while something is still open, and Hit Points read once for
everybody.

Violation 7 has been repaired since, and [what that repair showed](#violation-7-the-damage-was-shared-and-the-questions-were-not)
changes how to look for the next one. The rest of this record describes the
search as it was run, before the repair.

Base: `5155aac409`. Layer: Battle Runtime, played through the host transaction
(`settleBattleRuntimeTransaction`). Quint and MCP play were not run. Seven rules
are broken. Each fails the same way live and when every pause is saved and
restored. Red tests:
[hunt-areas-violations.test.ts](../../../../../../packages/battle-runtime/src/hunt-areas-violations.test.ts).
Scenes that follow the rules:
[hunt-areas-lawful.test.ts](../../../../../../packages/battle-runtime/src/hunt-areas-lawful.test.ts).

**Next question for the contract.** One event with many targets needs two
separate answers: on which state is each target's damage worked out, and what
stays open when a target leaves the battle. The present runtime gives different
answers in different procedures.

## Violations, the likeliest at a low-level table first

| #   | First level | Scene                                                                                                            | The rule                                             | What Battle does                                                                            |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | 3           | One Wizard's Grease and Flaming Sphere hold a Fighter as its turn ends (also Grease or the Sphere with Moonbeam) | Both areas ask their save                            | The first report ends the turn. The other save is lost: no damage, or not Prone             |
| 2   | 3           | A familiar with 1 Hit Point ends its turn beside Flaming Sphere, or in Moonbeam, and drops                       | The next creature in Initiative order has its turn   | The next creature's turn is skipped                                                         |
| 3   | 3           | Thunderwave pushes a Fighter 10 feet through Spike Growth                                                        | 4d4 damage for 10 feet                               | No question, and no act that could report it                                                |
| 4   | 3           | A Cleric at 4 Hit Points warded a Fighter. Burning Hands deals 8 to the Cleric and then to the Fighter           | The Cleric drops, the bond ends, the Fighter takes 8 | The Fighter takes 4 and the Cleric nothing for it. The same with Magic Missile              |
| 5   | 1           | A Fire Bolt has hit. A Wizard releases a readied Burning Hands that also drops the attacker's familiar           | The Fire Bolt deals its damage                       | The attack is gone: no damage, and the action is there again                                |
| 6   | 1           | Burning Hands hurts two Warlocks. The first one's Hellish Rebuke kills the caster                                | Nobody is left to burn                               | The second is offered a Rebuke at the dead caster. Taking it spends a slot and the Reaction |
| 7   | 1           | A Dragonborn's Breath Weapon drops an Orc                                                                        | Relentless Endurance is offered: 1 Hit Point         | No offer: 0 Hit Points                                                                      |

Violation 4 is fixed on `claude/1349-fix-area-damage-order`
([rules, expectations and result](one-roll-several-creatures.md)). The table keeps
what the base did.

Violation 5 has a second form. W's Fireball hurts A and B, and A answers with the
cone that drops W's familiar. B's Hellish Rebuke is then never offered.

The levels are the first at which one character, or two, can have the spells.
Violation 6 needs two creatures with Hellish Rebuke, and violation 7 an Orc
against a Dragonborn, so both stand low in spite of their level.

### Rules text

- 1. `spells.md:2902`, Grease: "A creature that enters the area or ends its turn
     there must also succeed on that save or fall Prone." `spells.md:2526`, Flaming
     Sphere: "Any creature that ends its turn within 5 feet of the sphere makes a
     Dexterity saving throw". `rules-glossary.md:1297` lets the person whose turn it
     is choose the order, not skip one. A107 says that different spells apply
     independently.
- 2. `spells.md:2297`: "When the familiar drops to 0 Hit Points, it disappears."
     Nothing takes a turn from anybody else.
- 3. `spells.md:5145`: "When a creature moves into or within the area, it takes 2d4
     Piercing damage for every 5 feet it travels." BEDR's
     [procedures](../../../procedures.md) already read a push this way.
- 4. `spells.md:5880`: the ward "has Resistance to all damage. Also, each time it
     takes damage, you take the same amount of damage." `spells.md:5882`: "The spell
     ends if you drop to 0 Hit Points".
- 5. `playing-the-game.md:695`: "If the reaction interrupts another creature's
     turn, that creature can continue its turn right after the Reaction."
- 6. `spells.md:3134`: "The creature that damaged you is momentarily surrounded by
     green flames. It makes a Dexterity saving throw". The text doesn't say in so
     many words that the creature must be alive. The project does: A73 lets a dead
     creature make no saves, and A88 skips a use whose target is dead.
- 7. `character-origins.md:323`: "When you are reduced to 0 Hit Points but not
     killed outright, you can drop to 1 Hit Point instead."

### Why violation 4 is wrong in every order

```text
Cleric 4, Fighter 40, 8 damage each       Cleric           Fighter
Cleric first: drops, the bond ends        0, no failure    40 - 8 = 32
Fighter first: 4 shared, then its own 8   0, one failure   40 - 4 = 36
Battle, Cleric first                      0, no failure    40 - 4 = 36
```

The Fighter keeps the Resistance of a bond that has ended, and the Cleric pays
nothing for it. A172 decides the same case for Dimension Door: "the second is
damaged on what the first damage left". No assumption says it for an area.
Dragon's Breath in this scene gives the first two lines (the control), so Battle
already has both behaviours.

Reading the damage as one instant, with no order, would keep the Resistance. Then
the Cleric would also owe the shared 4, which Battle doesn't take either.

### Where it comes from

These are from reading, except where a test is named.

| Cause                                                       | Violations | Source                                                                                                                                                                                                                               |
| ----------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A familiar leaves the battle in the middle of the damage    | 2, 5       | `damage-apply.ts` removes it at once, and `combatant-removal.ts` clears `interruptStack` ("Open procedures end"). After the removal the next creature is current, and `persistent-spatial-spell-procedures.ts` still ends "the" turn |
| An end-of-turn save is itself the End Turn                  | 1          | `movableZoneSave` and `persistentAreaSaveConditionSave` go on into `resolveDelegatedEndTurnCommand`. Spirit Guardians' save doesn't, so it can come before Moonbeam's (a lawful scene)                                               |
| Every target's damage is worked out on the state before any | 4          | `spells-resolve-save-gates.ts` and `spells-resolve-prepared-slot.ts` fix the amounts and then apply them in turn                                                                                                                     |
| A push is checked and then dropped                          | 3          | `creaturePushes` in `spells-resolve-save-gates.ts` is validated only                                                                                                                                                                 |
| A procedure deals shared damage without its questions       | 7          | `applyUnitFeatureAreaDamageEntries` in `unit-features.ts`, as it was then                                                                                                                                                            |
| The Reaction to damage doesn't look at the source's life    | 6          | `damage-taken-reaction-trigger-match.ts`                                                                                                                                                                                             |

A steed is the contrast for the first cause. `summoned-creature-departure.ts`
lets it leave only when no procedure is open, and the scene with it is right.

### Next to problems that are already tracked

- #1406 lists four walks that skip Spike Growth. A push isn't among them.
- #1184 has Relentless Endurance missing from Moonbeam and Flaming Sphere, and
  #1427 has the Concentration save missing from Breath Weapon. Relentless
  Endurance and Breath Weapon together are in neither.
- #1183 is about the missing offer after shared damage, not about who keeps the
  Resistance.

A search of the tracker found nothing for 1, 2, 5 and 6.

## Violation 7: the damage was shared, and the questions were not

This record first said that the Breath Weapon had damage code of its own. It
didn't. Its Hit Points were taken by the shared procedure, which also counted
Temporary Hit Points, Resistance, Massive Damage and Warding Bond's share. The
caller has to ask what the damage asks and hand the answers over, and this one
handed over none. The shared procedure took silence for "nothing was asked".

```text
Breath, 8 damage, Orc at 5 Hit Points      asked                  Orc
Before   save, roll, damage                -                      0, dying
Now      save, roll, choice, damage        1 Hit Point or 0       as chosen
```

So a search for code that writes Hit Points finds nothing here, and a search for
callers that leave the answers out finds it at once. The same procedure dealt the
damage of Land's Aid (Druid 3) and Sear Undead (Cleric 5), and the repair covers
all three. It asks each creature in turn, on what the damage before it left:

- the choice at 0 Hit Points, for damage of its own and for damage it shares;
- a save to keep Concentration, which was never asked, so that the damage could
  not end Concentration (#1427);
- after the use, the Reactions to the damage, such as Hellish Rebuke;
- Warding Bond by A172, as in violation 4: a caster of the bond who drops first
  leaves the other without its Resistance.

Scenes: [breath-weapon-damage.test.ts](../../../../../../packages/battle-runtime/src/breath-weapon-damage.test.ts),
live and restored. Until now no model reached this. Quint had the
rules of the trait and of the breath as separate cores, and nothing replayed
either against a battle. A [new model](../../../../../../packages/battle-runtime/battle-runtime-breath-weapon-damage.mbt.qnt)
imports both, and its replay fails on the old Runtime at the missing choice.

Two guards stand against the next case. A procedure that deals damage through
`settleAttributedCreatureDamage` now has to say what was answered, or it doesn't
compile. [A test](../../../../../../packages/battle-runtime/src/hit-point-loss-owners.test.ts)
finds production code that writes Hit Points anywhere but in the shared
procedure. Neither sees a caller that states an answer without asking, as the
next table shows.

### Damage that still leaves a question out

Found by listing every caller of the shared damage procedure with the answers it
passes. All but the last two were played on the repaired Runtime.

| First level | Shortest scene                                                                                             | Left out                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 3           | An Orc at 5 Hit Points ends its turn in Moonbeam or beside Flaming Sphere, and fails for 8                 | The choice at 0 Hit Points (#1184)                     |
| 3           | A Warlock with Hellish Rebuke ends its turn in either, and fails for 8                                     | The Reaction                                           |
| 3           | Dragon's Breath deals 8 to a Warlock with Hellish Rebuke                                                   | The Reaction. The choice at 0 Hit Points is offered    |
| 3           | A Monk redirects an attack (Deflect Attacks) at an Orc at 5 Hit Points, or at a creature that concentrates | The choice, and the save to keep Concentration (#1427) |
| 3           | Aid ends on an Orc at 5 Hit Points                                                                         | The choice. This is a loss of Hit Points, not damage   |

The last two come from reading the callers. #1427 has a run of the redirect
without the Concentration save.

A sixth row stood here: an Orc Cleric at 11 Hit Points warded a Fighter, and
Burning Hands dealt 8 to the Fighter and then to the Cleric. The Cleric's own 8
followed the shared 4 without the choice. The repair of
[one roll's damage to several creatures](one-roll-several-creatures.md) asks it.

## Seen, and not counted

- W holds B with Hold Person and burns A and B. A's Rebuke breaks W's
  Concentration, and B is free. B isn't offered its own Rebuke. The same happens
  when A holds B and loses Concentration to the area. B was Incapacitated when it
  took the damage, and the SRD is silent on whether it may still react. The
  question before the damage doesn't ask for B's facts, so Battle couldn't offer
  it.
- Fireball on a Druid and its ally with Protection from Energy halved the ally's
  damage even if the Druid was named first and lost the spell. Naming the ally
  first gives the same Hit Points, so this record called the result lawful. It has
  the cause of violation 4, and since that fix the order decides.
- Burning Hands accepts its caster in its own Cone. `rules-glossary.md:501` lets
  the creator decide that.
- An area accepts a dead creature in its list, says that it fails, and changes
  nothing.

## Scenes that follow the rules

Each is a test, live and restored.

1. A caster in its own Fireball loses Haste on somebody outside.
2. A caster that its own Fireball drops still hurts the others, and then fails the save against a Rebuke automatically.
3. A caster that fails against its own Hypnotic Pattern holds nobody; if it succeeds, it holds the other.
4. A list with a creature twice, a missing save or a stranger is refused and spends nothing. The right list then works.
5. Two Orcs that drop are each asked, and only the one that endures stands.
6. A dying creature takes one failure, a dead one nothing, and the third 8 damage.
7. Massive Damage goes by each creature's own maximum.
8. Dark One's Blessing for two kills asks to keep or replace, and is there before the Rebuke.
9. A creature that the area drops has no Reaction. The next one has.
10. Nor has one that only the shared damage drops.
11. The first Rebuke burns a warded caster, and through the bond drops the second Warlock, who then isn't asked.
12. An Orc caster endures the first Rebuke and falls to the second.
13. Haste lost in the area leaves its target no Reaction. Haste kept leaves it one.
14. Magic Missile at two creatures with Shield: each is asked, and only the one that casts it is safe.
15. A released Burning Hands inside a Fireball: the second creature reacts to it, and isn't asked again for the Fireball.
16. A familiar that Burning Hands itself drops, first or last in the list, leaves both Rebukes and the turn order.
17. A steed is hurt, and leaves with the Paladin whom the area killed, after the Reactions.
18. Damage wakes both sleepers, who failed the Dexterity save automatically, and Sleep ends.
19. Damage frees a creature from Hypnotic Pattern even on a successful save. The others stay held.
20. A Cleric that fails against Sleep loses Bless, and the other's next save has no 1d4. If the Cleric succeeds, it has.
21. Protection from Energy, as above.
22. Sanctuary doesn't keep an area off, and ends when its creature casts one.
23. Acid Splash asks one roll and spares the one that succeeds.
24. Magic Missile at both ends of a Warding Bond, when nobody drops.
25. Thunderwave pushes a creature into a Web, which asks its save on the same turn.
26. Spirit Guardians and then Moonbeam at one turn's end: the second is a failed Death Saving Throw.

## What was written down before the run

Commit `281c693d41` holds the expectations for 28 scenes. All that were run came
out as expected, except the red ones (its E4, E10, E17 and E24), and E26, which it
left open. Its E19 promised either order of Spirit Guardians and Moonbeam. Only
the first was played: Moonbeam's save ends the turn (violation 1). Its E22 (Turn
Undead) and E23 (Preserve Life) weren't run: existing tests cover both.

Violations 1, 2 and 5 were not in that list. They came up while the listed scenes
were played and read, so their expected results were first written as tests after
an exploratory run had shown the behaviour. The same is true of lawful scenes 2,
11, 12, 13 and 22.

## Reproduce

In `packages/battle-runtime`:

- `pnpm exec vitest run src/hunt-areas-violations.test.ts` is red on purpose. 28
  failed when the search ended, with 20 control runs passing. Since the repair of
  violation 7, 26 fail and 22 pass. With the repairs of the dropped familiar and of
  one roll's damage too, 12 fail and 36 pass: a turn that ends in two areas, the
  push through Spike Growth, and the second Rebuke at a dead caster.
- `pnpm exec vitest run src/hunt-areas-lawful.test.ts`: 58 runs pass.

## Not covered

Quint and MCP play, monsters' breath weapons (#421), Careful Spell and Sculpt
Spells with several targets, a third creature's grapple in a push (A204's stated
limit), pushes other than Thunderwave's, cover that one target gives another (the
table states it), and Heat Metal, whose damage goes by the same shared sequence.
The lawful scenes have no control that removes the rule from production code,
since this search changes none. Where a contrast was cheap, the scene plays both
branches (3, 13, 20, 22).
