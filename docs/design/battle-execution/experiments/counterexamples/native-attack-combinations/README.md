# Which attack combinations that Core gets wrong does the present Battle Runtime also get wrong?

The shared-Core fixture failed ten of seventeen
[mastery and miss sets](../../composition-series/mastery-and-miss/README.md).
The question here is which of those failures a player meets today. The present
Battle Runtime plays nine of the ten correctly. It shares one, with a refusal:
Heroic Inspiration can't reroll the die that Bless adds. It also misses a rule
that Core got right in its one push scene: a creature that is pushed, shoved or
dragged through Spike Growth takes no damage, and nothing tells the table.

So the ten failures are mostly gaps of the new Core. They are regressions that a
move to the present Core would cause, not bugs to fix in production first.

The scenes are in
[native-attack-combinations.test.ts](https://github.com/dearlordylord/5e-quint/blob/6bb1d41c57504d3ec3cebbdcdd5c6922c6c17108/packages/battle-runtime/src/native-attack-combinations.test.ts).
They run through the ordinary session transaction with catalog Units: spells are
cast, turns are ended and Reactions are answered. No effect is written into the
state. Each question must be the only one open when its answer comes. This is
evidence about Battle Runtime, not about Quint MBT or public MCP play.

The expected questions, Hit Points and costs were committed as `6bb1d41c57`
before the first combined run. That run showed the battle's own words for some
questions, which the tests then took over. Four expectations changed for another
reason, and all four were my set-up mistakes, listed at the end. The readied
greatsword, the shorter mark scene and the refused order were added later, each
written before it first ran. The Shove and drag scenes were added after the push
had failed, to see how far that failure reaches.

```sh
cd packages/battle-runtime
pnpm exec vitest run src/native-attack-combinations.test.ts
```

It reports 35 passes and 4 expected failures. With `test.fails` replaced by
`test`, exactly those 4 fail. The author of the tests also judged the results.
Nobody else has reviewed them.

## Results

Battle admits every Unit involved: the seven Weapon Masteries (`mastery_*`, each
with its own `weaponMastery…` profile), `feat_savage_attacker`
(`weaponDamageDiceRollChoice`), `feat_great_weapon_fighting`
(`attackDamageDieFloor`), `barbarian_rage`, and all ten spells. "Gap" marks the
scenes that stop in Core. Test names are shortened to what finds them.

| Scene                                                 | Core fixture                 | Native Battle Runtime                                    | Quote that decides                                                                                                                                     | Test                                         |
| ----------------------------------------------------- | ---------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Graze, Shield, Hellish Rebuke                         | Pass                         | Correct. 19 HP, AC 20, no Rebuke                         | [Shield](../../../../../../.references/srd-5.2.1/spells.md#L4915): "including against the triggering attack"                                           | Shield turns 15 into a miss                  |
| Graze, Concentration, Hellish Rebuke                  | Gap: Rebuke first            | Correct. Save, then Rebuke                               | [Concentration](../../../../../../.references/srd-5.2.1/rules-glossary.md#L457): "If you take damage, you must succeed on a Constitution saving throw" | Graze damage: the save comes before Rebuke   |
| Sacred Flame, Bane, Concentration, Hellish Rebuke     | Gap: striker at 8 HP, not 15 | Correct. The broken Bane is gone from the striker's save | [Bane](../../../../../../.references/srd-5.2.1/spells.md#L697): "before the spell ends"                                                                | Sacred Flame                                 |
| Cleave, Shield on the second creature                 | Gap: needless order question | Correct. No order question                               | [Ruling A88](../../../../../assumptions/rolls-hits-and-reactions.md): Cleave always follows damage                                                     | follows the damage without an order question |
| Cleave, Shield, Hunter's Mark, Ensnaring Strike       | Pass                         | Correct in both orders                                   | [Hunter's Mark](../../../../../../.references/srd-5.2.1/spells.md#L3240): "Until the spell ends"                                                       | before / after Ensnaring Strike              |
| The same, Cleave ordered before the damage            | Gap: accepts it              | Correct. Refuses it                                      | The same                                                                                                                                               | can't be ordered before the damage           |
| Cleave, Hellish Rebuke that drops the attacker        | Pass                         | Correct. No follow-up                                    | [Ruling A190](../../../../../assumptions/rolls-hits-and-reactions.md)                                                                                  | a Rebuke that drops the attacker             |
| Topple, readied Ray, Concentration, Hunter's Mark     | Gap: loses the mark die      | Correct. Keeps it, 9 HP                                  | [Hunter's Mark](../../../../../../.references/srd-5.2.1/spells.md#L3240): "whenever you hit it with an attack roll"; ruling A90                        | a readied Ray against Hunter's Mark          |
| Ensnaring Strike before the damage, Hunter's Mark     | Not run                      | Correct. Keeps the die                                   | The same                                                                                                                                               | the hit keeps the mark's die                 |
| Topple, readied greatsword, Shield, Graze             | Pass, nested                 | Nesting unsupported. One after the other: correct, 10 HP | [Ready](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1206): "right after the trigger finishes"                                           | a readied greatsword                         |
| Vex, Sap, Nick                                        | Gap: Sap survives a miss     | Correct. A miss spends both                              | [Sap](../../../../../../.references/srd-5.2.1/equipment.md#L106): "on its next attack roll"                                                            | a miss spends Vex and Sap together           |
| Bless, Bane, Heroic Inspiration on the d20            | Gap: no step after the roll  | Correct. Lists both dice and rerolls the d20             | [Bless](../../../../../../.references/srd-5.2.1/spells.md#L810): "adds 1d4 to the attack roll"                                                         | the d20 can be rerolled                      |
| Heroic Inspiration on the Bless die                   | Gap                          | **Unsupported, honestly refused**                        | [Heroic Inspiration](../../../../../../.references/srd-5.2.1/rules-glossary.md#L867): "reroll any die"                                                 | Heroic Inspiration on the Bless die          |
| Sanctuary, Shield, Nick                               | Gap: the ward stays          | Correct. Casting Shield ends it                          | [Sanctuary](../../../../../../.references/srd-5.2.1/spells.md#L4709): "casts a spell"                                                                  | casting Shield ends the caster's own ward    |
| Sanctuary, Hellish Rebuke, Nick                       | Pass                         | Correct                                                  | The same                                                                                                                                               | casting Hellish Rebuke ends it too           |
| Sanctuary retargeting, Vex, Hunter's Mark, Nick       | Pass                         | Correct. Both stay with the warded creature              | [Vex](../../../../../../.references/srd-5.2.1/equipment.md#L112): "against that creature"                                                              | stay with a ward's creature                  |
| Push, Spike Growth                                    | Pass, distance supplied      | **Unsupported, silently wrong.** No damage, no question  | [Spike Growth](../../../../../../.references/srd-5.2.1/spells.md#L5145): "moves into or within the area"                                               | pushed with a Warhammer                      |
| Shove or Grapple drag into Spike Growth               | Not run                      | **Unsupported, silently wrong**                          | The same                                                                                                                                               | shoved / dragged                             |
| Savage Attacker, Great Weapon Fighting, Hunter's Mark | Gap: no second roll          | Correct. 7 HP                                            | [Savage Attacker](../../../../../../.references/srd-5.2.1/feats.md#L49): "roll the weapon's damage dice twice and use either roll"                     | rolls the weapon dice twice                  |
| Natural 20, Shield, Graze, Hunter's Mark              | Gap: a miss                  | Correct. 18 damage                                       | [Critical Hit](../../../../../../.references/srd-5.2.1/rules-glossary.md#L553): "regardless of any modifiers or the target's AC"                       | stays a Critical Hit                         |
| Hunter's Mark, Rage's Resistance                      | Gap: halves nothing          | Correct. 4 Slashing + 5 Force                            | [Rage](../../../../../../.references/srd-5.2.1/classes.md#L242): "Resistance to Bludgeoning, Piercing, and Slashing damage"                            | Rage true, Hunter's Mark true                |

## 1. Spike Growth ignores a creature that something else moves

[Spike Growth](../../../../../../.references/srd-5.2.1/spells.md#L5145): "When a
creature moves into or within the area, it takes 2d4 Piercing damage for every 5
feet it travels."

An ally's Spike Growth lies behind the target. The attacker hits with a
Warhammer and pushes the target 5 feet into it.

```text
Use Push                         use
where does the push end?         5 feet away, in the spikes
                                 expected 2d4 for the target
damage 1d8                       what the battle asks instead
```

The answer about the push holds only a distance and a place. It has no field for
an area, no later act reports the crossing, and no message says that the damage
was left out. The target keeps 5 Hit Points too many on average for each 5 feet,
and the table learns nothing. The same happens after a Shove and after a
grappler walks 5 feet along the edge and drags the target through the spikes.

Does "moves" include a creature that is moved? The SRD never defines the word
for areas. Three things favor yes. Spike Growth has no word such as "willingly",
which [Hallow](../../../../../../.references/srd-5.2.1/spells.md#L3025) uses when
it means that. The [Opportunity Attack
rule](../../../../../../.references/srd-5.2.1/playing-the-game.md#L1098) speaks of
"when you are moved without using your movement", so being moved is a way to
move. And the engine already deals this damage to a creature that a Monk carries,
which uses no movement of its own
(`battle-runtime-monk-focus-carried-spike-growth.test.ts`). The other reading is
that only a creature's own movement counts. No project ruling takes it. I
recommend the first reading and a ruling that says so.

A push already asks whether a third creature's grapple still holds
([ruling A204](../../../../../assumptions/space-sight-movement-and-areas.md)). It
could ask about the area in the same place.

## 2. Heroic Inspiration rerolls only the d20 of an attack roll

[Heroic Inspiration](../../../../../../.references/srd-5.2.1/rules-glossary.md#L867):
"you can expend it to reroll any die immediately after rolling it, and you must
use the new roll."

The attacker has Bless and Bane and rolls 8 on the d20, 2 for Bless and 1 for
Bane. That is 14 against AC 15. Rerolling the Bless die into a 4 makes 16, a hit.
The battle offers Heroic Inspiration on this roll and refuses that use:
"Heroic Inspiration replacement roll must keep the original roll's modifiers;
only the d20 changes."

The refusal is honest, so the table knows. The table can still report 16 as the
first roll. The hit then counts, but the character keeps its Heroic Inspiration.

## What is not a bug here

- **A readied attack inside another attack.** A readied spell can answer the
  failed Topple save before the damage is rolled. A readied weapon attack can't.
  The table reports its trigger as an act of its own, which it can do only after
  the first attack ends. The scene therefore runs one after the other and reaches
  the same Hit Points. [Ready](../../../../../../.references/srd-5.2.1/rules-glossary.md)
  puts the Reaction "right after the trigger finishes", so a scene in which the
  first damage would drop the target could differ. That scene has not been run.
- **The order of a Concentration save and Hellish Rebuke.** The battle always
  asks the save first. The SRD does not say so directly. This is the reading that
  the Core set used too.
- **The mark's die after the mark ends.** The battle keeps it, as
  [ruling A90](../../../../../assumptions/rolls-hits-and-reactions.md) says. The
  result holds for the Ray scene and for a shorter one without an ally, in which
  the Ranger's own Ensnaring Strike ends the mark before the damage roll.

## How sure the red tests are

The four violations are `test.fails` cases. Such a case turns red when the rule
is repaired. Its set-up runs in `beforeAll`, where a failure is not inverted, so
only the one missing question or refusal can make it pass. Each has a control
that reaches the same point and passes: the d20 reroll for Heroic Inspiration and
a creature that walks into the spikes for the three forced moves.

The quotes and sums of all seventeen Core sets were checked again against the
SRD. They hold. Two remarks. The Core scene for Sanctuary and Hellish Rebuke
leaves Vex out although a Shortsword opens it, so its second attack is normal
there and has Advantage here. Great Weapon Fighting says "any 1 or 2 on a damage
die", and both the set and the battle count the Hunter's Mark die among them.

My set-up mistakes were that same Vex, the target's own Concentration on Bane in
the Bless scene, an attack bonus without the Proficiency Bonus, and a Cleave that
I expected the battle to begin without a separate "Use Cleave" question.

## How likely is each violation at a low-level table?

1. **Pushed, shoved or dragged through Spike Growth.** From level 3, a Druid or a
   Ranger from level 5. Placing the spikes and moving enemies through them is the
   usual reason to combine these. The damage is lost silently on every 5 feet.
   Any character can Shove or Grapple.
2. **Heroic Inspiration on the Bless die.** From level 1. It needs both on one
   roll, and rerolling the d20 is usually better, so few players try it.
