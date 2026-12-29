# Porting rules: for swarm workers

Most records of the production content are translated by a tool, not by hand. Look at `PORT-SWARM.md` and
`tools/port/STATUS.md` first. What follows is for a rule that you write yourself, and it explains the shapes.

You turn D&D 5e rules into data that one interpreter runs. You do not write an interpreter case and
you do not prove theorems. The oracle, not a proof, says whether your data means what the rule says.

## What you may touch

| File | Change |
|---|---|
| `Dnd/Features/<Name>.lean` | new, yours alone |
| `Dnd/Registry.lean` | two lines: one `import`, one in `modules` |
| `oracle/cases/<name>-*.json` | new, yours alone |
| `oracle/vocabulary.json` | one line for each effect id of yours |
| `oracle/sheets.json` | a word on a sheet, or a new sheet |

**Nothing else.** If a rule needs a word that the vocabulary does not have, see the last section.

Ids: your kickoff names your block of numbers. Use it for actions, reactions, effects, features,
resources, marks and announcement tags. Two features that share the id of an action, a reaction or
an effect break the build at `allRules_wf`. Clashes of features, resources, marks and tags are not
detected. Ids 0 to 10 are shared (`Mark.slot` 0, `prone` 1, spell slots 2 to 10, `Basic.statBlock` 5).

## Registration

The feature file ends with `def module : Module where …`. `Module` has two proof fields, `wf` and
`single`, that prove themselves with `by decide`, so you do not write them. In the registry:

```lean
import Dnd.Features.BrownBear     -- among the imports
  , BrownBear.module              -- in `modules`
```

`allRules_wf` composes the proofs of the modules (`merge_wf`) and checks only that ids are distinct,
in one pass. It does not get slow with a thousand rules. If it fails (`application type mismatch`, `true =
true`), put `#eval allRules.clashes` at the end of the registry for a moment: it names the ids.

If `could not synthesize default value for field 'wf'` appears, find the clause:
`example : action.WF := by decide`, then `#eval` or `decide` the parts that `ActionSpec.WF` in
`Dnd/WellFormed.lean` lists. The usual reasons: no price, a price that is only a slot for a spell,
an effect that is not in `effects`, `concentration := true` on the effect but not on the action,
a guard on a roll that the body has not made, an answer without a price that does more than its trigger
allows, an answer that costs no Reaction and is neither forced nor about somebody's own roll.

## Facts: what the model does not know

There is no map. The caller says what is so, along with the input, about each creature as it stands
to the source: `far` (more than 5 feet), `outOfRange`, `longRange`, `halfCover`,
`threeQuartersCover`, `totalCover`, `unseen`, `blindToSource`, `allyNear`, `enemyNear`, `reachLeft`,
`fearOutOfSight`, `seesInvisibleSource`, `seenThoughInvisible`, `cannotReact <reaction>`. What is not
said is not so, so by default everybody is within 5 feet and sees everybody.

The interpreter uses them: targets out of range or behind Total Cover are refused, cover adds to
Armor Class and Dexterity saves, sight and range give Advantage and Disadvantage. A rule only reads
them where it says so, as `role := .told .reachLeft`. The targets of an area are simply the targets.

In scenarios and cases: `guiding-bolt goblin:far`, `attack goblin:long-range:half-cover`, `#1` for
attack number 1 of the stat block, `@wizard:no-counterspell` for something about a creature that is no
target. In an oracle case the TypeScript side ignores these words and keeps to its own table facts:
melee targets at 5 feet, targets of ranged spells at 30, everybody sees everybody. So say in a case only
what agrees with that, such as `guiding-bolt goblin:far`. Anything else goes into `scenarios/`.

For a chosen follow-up attack, `near-horde-breaker` or `near-mastery-cleave` is
the caller's eligibility assertion for the pending original attack. It includes
the specified distances and reach/range; Horde Breaker also entrusts the
not-attacked-this-turn clause to the caller, since this model has no attack-target
history ledger. The model independently checks a submitted selected response's
nonempty/max target count, known living-or-dying identities and exclusion of the
original target before paying for it. The offer and a decline need no target
facts. An eligibility assertion cannot override an identity the model knows is
forbidden, and a response cannot silently truncate an overfull selected set.

## Shapes

Copy the nearest file and change the data. Every record has a doc comment that names its SRD section.

### A weapon attack with two damage types

A blow is a list of packets. Each has dice, a bonus and a type. They hurt once, and Resistance,
Immunity and Vulnerability look at each type by itself. An attack of a stat block carries its second
type as a rider. This is a Wight-like sword, 1d8 + 2 Slashing plus 1d8 Necrotic:

```lean
def sword : Weapon where
  diceCount := 1
  diceSides := 8
  ability := .str
  damageType := .slashing
  toHit := some 4                 -- as printed. Leave it out for characters
  flat := some 2                  -- as printed. Leave it out: the ability modifier
  riders := [{ dice := .dice (.flat 1) 8, type := .fixed .necrotic }]
```

`drains := true` on a packet is "its Hit Point maximum decreases by an amount equal to the damage taken" from
that packet (`Specter.lean`). Healing stops at the lower maximum, and a maximum of 0 kills. It works in
`.damage`, not in `shared`. `needs := .advantage` on a packet is "if the attack roll had Advantage" (the goblin's 1d4). Riders of
an effect are `EffectKind.riders`, for the bearer's attacks, and `markRiders`, for the source's
attacks against the bearer (`HuntersMark.lean`). Riders of a feature are `Passive.riders`. For a spell
or a save write the packets in the operation: `.damage [{ dice := .dice (.flat 2) 6, type := .fixed .fire },
{ dice := .dice (.flat 2) 6, type := .fixed .radiant }]`, for an area in `shared`.

### A save spell with a condition: `HoldPerson.lean`

```lean
def effect : EffectKind where
  id := ⟨150⟩
  conditions := [.paralyzed]      -- all that the condition does is a table in Dnd/Conditions.lean
  expiry := .startOfSource 10     -- 1 minute
  concentration := true

def action : ActionSpec where
  id := ⟨150⟩
  magic := .spell 2               -- no default: `.mundane`, `.cantrip` or `.spell level`
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, resource := some (.spellSlot2, 1) }
  targeting := .creatures 1
  targetRequires := [.ofType [.humanoid]]
  concentration := true
  body :=
    [{ op := .saveRoll .wis (.spell .wis) }, { op := .applyEffect effect .target, guard := .notSaved }]
```

The slot is spent when the spell takes effect, so a countered caster keeps it. "One spell with a slot
per turn" follows from the slot in the price. You do not write it. The repeated save at the end of each
turn is a forced reaction, in the same file. `prone` is shared: apply it, do not define your own.

### A reaction: `Shield.lean`, `Counterspell.lean`

```lean
def reaction : ReactionSpec where
  id := ⟨20⟩
  magic := .spell 1
  trigger := .attackHit
  role := .target                 -- .other: anybody but the source. .told fact: whom the caller names
  requires := [.hasFeature feature]
  aim := .self
  cost := { budget := { reactions := 1 }, resource := some (.spellSlot1, 1) }
  body := [{ op := .applyEffect effect .target }]
```

### A choice after a roll: `HitChoices.lean`

A `ReactionSpec` is any answer to something that has happened. Its price says what it is:

| Price | It is |
|---|---|
| a Reaction | a Reaction |
| a use, a slot, a Bonus Action, a mark, or nothing, with `role := .source` | a choice of the attacker about its own hit |
| the same, with `trigger := .saveFailed` | a choice after a failed save |
| `forced := true` | a consequence. Nobody is asked |

`alters` changes the roll that is answered, `body` does something else, before the damage is rolled:

```lean
def sneakAttack : ReactionSpec where
  id := ⟨340⟩
  magic := .mundane
  trigger := .attackHit                          -- the total and a Critical Hit are known
  role := .source
  requires := [.hasFeature ⟨340⟩]
  occasions :=                                   -- one of these lists has to hold
    [[.advantage, .withTag .finesse], [.told .allyNear, .noDisadvantage, .withTag .finesse]]
  aim := .target
  cost := { marks := [{ id := 340 }] }           -- once per turn
  alters := [.addPackets [{ dice := .dice .halfLevel 6, type := .weapon }]]
  body := []

def topple : ReactionSpec where                  -- a save or a condition on a hit
  …
  body := [{ op := .saveRoll .con (.ability .str) }, { op := .applyEffect prone .target, guard := .notSaved }]
```

* `.addPackets` joins the blow of the hit: the dice double after a Critical Hit, and Concentration is
  tested once. `.halveBlow` is Uncanny Dodge. `.succeed` is Legendary Resistance, with
  `trigger := .saveFailed`, `role := .target` and `cost := { resource := some (r, 1) }`.
* `targetRequires := [.ofType [.undead]]` asks something of the target. A Smite that does more against the
  undead is two records.
* A bonus that is not a choice (a mastery that always works) is a rider or a forced answer.
* Without a price the body may only do what is below its trigger: after a hit no other attack roll, after
  a failed save nothing that rolls. `by decide` on `wf` says so.
* `.withTag .finesse` looks at `Weapon.tags`. Fill them in: `.finesse`, `.ranged`, `.light`, `.heavy`,
  `.twoHanded`. A weapon without tags is a melee weapon with no property.
* `.ability .str` is the DC 8 + modifier + Proficiency Bonus of something that is no spell.
* The one who rolled answers last, so a Smite is not offered on a hit that a Shield has stopped.
* Damage after a failed save that somebody may answer waits for the answer. Whoever drives `step` then
  gives the empty roll `.dice []`. The scenario runner and the oracle do it by themselves.

Forced answers may deal damage: `.turnStarts` and `.turnEnds` with `.saveRoll` and `.damage`, or
`.attackHit` with `aim := .source` for damage to whoever has hit.

### Ability checks, saves of one's choice, contests and escapes: `Grapple.lean`

`Op.test who ways against` is any D20 Test that is no attack. Whoever rolls chooses among the ways: the
caller says `goblin:way-1` for the second, and says it with the command.

```lean
{ op := .test .target [.save .str, .save .dex] (.dc (.ability .str)) }        -- "it chooses which"
{ op := .test .source [.check .int (some .investigation)] (.dc (.flat 20)) }
```

* `.saved` and `.notSaved` afterwards mean success and failure, for checks too.
* A contest is `contest [.check .str (some .athletics)] [.check .dex (some .acrobatics)]`. The source rolls
  first. `.notSaved` then says that the source has won. A tie goes to the target.
* An effect that a check ends says so itself: `escape := some { ways := […], dc := .flat 14 }` on the
  `EffectKind`, "escape DC 14". The DC is read off the creature that caused the effect. The action `escape`
  ends an effect with `.grappled`, `break-free` one with `.restrained`. Do not write your own. For another
  condition: `Grapple.escape id tag`.
* `largerBy := some 1` on an action: the target is at most one size larger than the actor.
* On a sheet: `skills := [(.perception, 13)]` with the whole bonus as printed, and `printedSaves := [(.dex, 6)]`
  where the save bonus is not modifier plus Proficiency Bonus.
* `Contribution` has `checkModes`, `checkBonus` and `checkDice`. Poisoned, Frightened and Exhaustion use them.

### A zone or an aura: `Moonbeam.lean`

A zone is an effect on the one who has made it, and the caller says who is inside. A place and a creature
as its centre are the same thing for the rule. `Zone` makes the two forced answers, with the body once per
turn for each creature:

```lean
import Dnd.Zones

def zone : Zone where
  effect := beam                  -- on the caster, with the duration and `concentration := true`
  first := 380                    -- ids 380 and 381 of reactions, mark 380
  affects := []                   -- requirements on the creature, such as `.notOfType [.undead]`
  body :=
    [{ op := .saveRoll .con (.spell .wis) },
     { op := .damage [{ dice := .dice (.flat 2) 10, type := .fixed .radiant }] (half := true) }]

reactions := zone.reactions       -- or `[zone.atEnd]` if entering does nothing
words := zone.words "moonbeam"
```

* The facts: `end @goblin:in-moonbeam` when a turn ends inside, `move @goblin:into-moonbeam` for a step that
  enters.
* The spell itself applies the effect to `.source`. If it acts at once on those inside, they are its targets, and
  the body notes it: `{ op := .mark zone.mark .target }`. Give it a second action for a place where nobody is.
* An action that moves the zone onto creatures has them as targets, `targetRequires := [.unmarked zone.mark]`
  and `body := zone.once`.
* "Starts its turn inside": a forced answer with `.turnStarts` and `.told (.inside …)`, see `StinkingCloud`. What a zone
  does all the time for its maker and allies: `Aura`, below. Not there yet: a creature that is pushed in, half Speed, a
  zone that outlives its maker, an area that makes immune (Silence).

### Speeds: `AdultWhiteDragon.lean`

On the sheet, in steps of 5 feet: `speed := 8` for walking, `speeds := [(.burrow, 6), (.fly, 16), (.swim, 8)]`
for the others, `hover := true`. A Speed that is not listed the creature does not have. Which one a move
uses is said with the command: `move by-fly`, also `by-swim`, `by-climb`, `by-burrow`. What is moved counts
against every Speed. A price of half the Speed is `cost := { halfSpeed := true }`. Dash by another Speed than
walking: `Opportunity.dash id .fly`. Swimming or climbing without such a Speed costs more steps of walking.
The caller counts them.

### Legendary actions: `AdultWhiteDragon.lean`

A legendary action is an action that costs a legendary use and requires `.othersTurn`. The creature is
asked at the end of each other creature's turn, once, while it has a use left. The uses come back at the
start of its own turn.

```lean
def freezingBurst : ActionSpec where
  id := ⟨353⟩
  magic := .mundane
  requires := [.hasFeature feature, .othersTurn]
  cost := { budget := { legendary := 1 }, marks := [{ id := 353, scope := .round }] }
  …
verbs := [("freezing-burst", .legend freezingBurst.id)]
grants := [("adult-white-dragon", fun c => (c.learn feature).legend 3)]     -- 3 uses, in the lair 4
```

* The mark with `.round` is "can't take this action again until the start of its next turn".
* "It makes one Rend attack": `Basic.legendary 354 0`. "It moves up to half its Speed" is up to the caller.
* "It uses Spellcasting to cast X": the entry of the list with `takes := some { legendary := 1 }` and
  `.othersTurn` added to `requires`.
* In a scenario `end` is followed by `legendary-action:3`. Answer with the word of the action or `decline`.

### A passive trait

```lean
def passive : Passive where
  feature := feature
  contribution := { saveModes := { PerAbility.all {} with wis := { adv := 1 } } }
```

`Contribution` has the fixed and dice bonuses and modes of attack rolls, of attacks against the bearer,
Armor Class and saves. `attackWhen` and `defenseWhen` count only near, far, in sight of what one
fears, or while the Invisible condition holds. Resistances and immunities that never change belong on
the sheet.

### A feature with a limit per turn: `ActionSurge.lean`

```lean
/-- "Only once on a turn." -/
def used : Mark := { id := 60 }

def action : ActionSpec where
  id := ⟨60⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { resource := some (resource, 1), marks := [used] }
  targeting := .self
  body := [{ op := .gain .action (.flat 1) }]
```

Paying sets the mark, and nobody pays while it is set. `scope := .turn` (the default) lasts until the
current turn ends, whoever's it is, `.round` until the owner's next turn starts, `.recharge n` until
a d6 shows `n` or more. For effects use
`expiry`: `.startOfSource 1` is "until the start of your next turn", `.endOfTurn` "until the end of the
current turn", `.startOfBearer`, `.endOfBearer` count the turns of the target.

### Limited uses and Recharge: `Ape.lean`, `AdultRedDragon.lean`

Uses are a resource in the price of any action or reaction. The number is on the sheet:

```lean
cost := { budget := { actions := 1 }, resource := some (⟨310⟩, 1) }      -- "3/Day", "2 uses per Long Rest"
grants := [("…", Creature.learn feature (some (⟨310⟩, 3)))]
```

"Recharge 5–6" is a mark that is lost by a die. The interpreter asks for the d6 at the start of each
turn of its owner while the ability is spent. In scenarios and cases answer it with `dice 5`:

```lean
def fireBreath : ActionSpec where
  id := ⟨312⟩
  magic := .mundane
  requires := [.hasFeature feature]
  cost := { budget := { actions := 1 }, marks := [{ id := 312, scope := .recharge 5 }] }
  targeting := .creatures 20 (others := true)
  shared := [{ dice := .dice (.flat 17) 6, type := .fixed .fire }]
  body := [{ op := .saveDamage .dex (.flat 21) }]
```

An attack of the stat block with a limit: `Basic.named 302 1 (limits := [recharge])`, `(uses := some
(⟨302⟩, 1))`. Two abilities that share one die or one pool have the same mark or resource. What a rest
gives back is not part of a battle: `Limit` and `Creature.rest` in `Dnd/Uses.lean` say it for a sheet.

### The spell list of a stat block: `SpellMonsters.lean`

The list names spell records of other modules. Each entry becomes an action with the next id, for uses
per day instead of a slot. The printed numbers go on the sheet and stand in for whatever ability the
spell names, so `.spell .wis` in the spell record is right for every caster:

```lean
import Dnd.Spellcasting

def fanatic : SpellList where
  owner := ⟨330⟩
  first := 330                    -- ids 330, 331, … of actions and of resources
  groups := [{ uses := .atWill, spells := [Light.action, Thaumaturgy.action] },
             { uses := .each 1, spells := [HoldPerson.action] }]

def module : Module where
  rules := { actions := fanatic.actions }
  borrows := [HoldPerson.effect]  -- effects of other modules that these rules apply
  verbs := [("fanatic:hold-person", .action ⟨332⟩)]
  grants := [("cultist-fanatic", Creature.learnSpells fanatic
    { ability := .wis, saveDc := some 12, attackBonus := some 4 })]
```

* `.each n` is "n/Day Each", `.together n` one pool for the line ("2/Day: casts Bless or Sanctuary").
* "Fireball (level 4 version)" is the record at that level: `Fireball.burst 161 _ 4 9`.
* A list under "Bonus Actions" has `takes := some { bonusActions := 1 }`.
* A spell cast as a Reaction: `Shield.reaction.innate 322 owner (some resource)`.
* In a spell write the modifier as `bonus := .spell .wis`, not `.ability .wis`, or a monster would add its
  Wisdom whatever it casts with.
* Leave a spell without a record out of the list and report it.

### A monster with Multiattack: `BrownBear.lean`

The stat block has numbered attacks: `weapon` is 0, `moreAttacks` are 1, 2, …

```lean
def passive : Passive := { feature, multiattack := [[0], [1]] }     -- one bite and one claw
```

`[[0, 1], [0, 1]]` is "two attacks, bite or claw in any combination". `Basic.named id n` makes attack
`n` an action of its own (`id`) and an attack that a Multiattack owes (`id + 1`). What a hit with it does besides is
`Basic.onHit id feature n body (sizes := some .large)`, a forced answer to every hit with that attack, also of an
Opportunity Attack. Whatever attacks ends its body with `{ op := .aftermath, guard := .hit }`. The sheet needs
`Basic.statBlock` and the feature of the passive.

### Words of wave 9

Each has a law in `Dnd/Laws.lean` that says what it means. The file in brackets shows it in use.

| To say | Write |
|---|---|
| no dice at all, "1 damage", "regains 10 Hit Points" | `DiceSource.dice (.flat 0) 1` with a bonus; a weapon with `diceCount := 0` |
| against spells and other magical effects | `Contribution.magicModes`, `magicProof`. Give every record its `magic`: `.effect` for what a spell does later |
| an ally next to the target | `attackWhen := { allyNear := { adv := 1 } }`, the caller says `goblin:ally-near` |
| a die or a number added to a roll that is seen, or taken off, or rolled again | answer with `Op.adjust (.raise …)`, `(.lower …)`, `Op.reroll`, trigger `.saveFailed`, `.attackMissed`, `.attackHit` (BardBardicInspiration) |
| less damage of the attack | `Op.adjust (.lessen …)`. No damage after a save: `Contribution.evades` |
| dice by the level | `DiceSource.byLevel [(from level, count, sides), …]` |
| something for everybody near, at the start or end of a turn | forced, `aim := .each (.told (.inside id))`, `shared` damage, `eachRequires`; "immune for 24 hours" is `unless_` |
| a bonus of some attacks or spells only | `Modifier` with `of : List Filter`, on a `Passive` or an `EffectKind`; `least := some 1` |
| dropping to 0 Hit Points | trigger `.wouldDrop` with `Op.survive`, `.dropped` for what follows, `compulsory`, `posthumous` |
| Temporary Hit Points | `Op.gainTempHp` |
| one more attack as the answer to an attack | `cost := { budget := { extras := 1 }, marks := … }`, `Basic.hitWith .weaponRest`, `most := some 1` (MasteryCleave) |
| Advantage for one attacker only, on the next attack | `endsOn := [.attackedBySource]`, `markModes` (MasteryVex) |
| an aura or a place that helps all the time | `Aura` on a `Passive` or an `EffectKind`: `members`, `saveBonus`, `acBonus`, modes. The best of each kind counts (PaladinAuraOfProtection) |
| cannot act while it has a condition from this | `bars` with `barsWith := some .poisoned` |
| in the place of an attack | `AttackAction.instead`: the caller takes `attack-action` first (MagicItemJavelinOfLightning) |
| when you take the Attack action | a body that starts with `AttackAction.take.body` (PaladinSacredWeapon) |
| an attack with a spellcasting ability | `.attackRoll (.weaponWith a)`, `bonus := .weaponWith a` (TrueStrike) |
| the weapon's damage in another type | an answer to `.attackHit` with `alters := [.retype .radiant]` |
| against whoever I hold, against Opportunity Attacks | `Passive.holds`, `Passive.guards`; against the source of an effect `EffectKind.sourceModes` |
| one resource turned into another | `Op.exchange r n r' m most` with `requires := [.hasUses r n, .expended r' most]`. It is refused by `decide` if somebody could gain by it |
| more healing with a spell slot | `Passive.mends` |
| a price that the player chooses | a choice of a number: one action for each (PaladinLayOnHands) |
| a score for a while, a higher spell save DC | `EffectKind.scores`, `EffectKind.spellDc` |

### Words of wave 10

| To say | Write |
|---|---|
| only while it is bloodied, wounded, not Incapacitated … | `Passive.whilst : List Like` |
| Advantage against whoever is like this, or for whoever attacks it | `versus`, `wary : List (List Like × Modes)`; a guard on the target after the hit: `Guard.target` |
| some ability checks: one skill, to end a condition, with proficiency, a lowest die | `checks : List CheckShift` |
| saves to avoid or end a condition | `saves : List SaveShift`. Nobody says which conditions: the interpreter reads the body (`stakes`) |
| in sunlight, in bright light | an `Aura` with `.selfInside` in the shared places; the caller says `@x:in-sunlight` |
| a changed Speed | `EffectKind.speed : SpeedShift` with `plus` (steps of 5 feet), `halved`, `doubled`, `grants` |
| a changed size, "loses 1d4 damage but at least 1 is left" | `EffectKind.size`, `Op.adjust (.shave …)` |
| it cannot change its shape, it goes back to it | `EffectKind.pins`, `Op.revert` |
| cannot regain Hit Points; every healing die is the highest | `noHeal`, `dry`; `healMost` |
| hits that add up | `EffectKind.stacks := true` |
| when it hurts whoever touches it, or hits it in a melee | forced, `.struck`, `aim := .source`, `[.melee]` (FireShield) |
| until the caster or its allies harm it | `ReactionSpec.bySide` |
| what comes some turns later | `Requirement.turnsLeft e least most` (StormOfVengeance) |
| ends when it attacks, casts or deals damage | `endsOn := [.attacks]`, a forced answer to `.casts`; a spell cast as an answer says so itself: `EffectRef.endedBy .casts` |
| cannot cast, cannot attack | `bars := [.casting]`, `[.striking]` |
| one more action, but not the Magic action | `Amount.plain`; an action that is one says `magicAction := true` |
| when a spell with a slot heals | trigger `.healed` |
| after a failed ability check | trigger `.checkFailed` |
| a Critical Hit on 19 or 20; none at all | `Modifier.critFrom`; `Contribution.noCrit` |
| it cannot benefit from being Invisible | `conditionImmunities := [.invisible]` on the effect |
| "roll 1d10 to determine what it does" | `Op.roll 10`, then `.rolled least most` as a guard. `Erratic.behaves` has the table and the three usual behaviours |
| it must use its Reaction | `Op.forfeit { reactions := 1 }` |
| one melee attack and nothing else | an action with `melee := true` that `requires` the effect (`Erratic.lashOut`) |
| damage of a type heals it | `Passive.absorbs`, and the immunity on the sheet |
| a creature that is brought to the battle | `Op.summon` through `tools/port/kinds/spawned.py`; `stays` if nobody can send it away |

### Words of wave 11

**A change of meaning.** `.endOfSource 1` and `.endOfBearer 1` are the end of the *next* turn, whoever's turn it is when the effect comes: the
end of a turn that goes on does not count. Data that wrote 2 for its own turn writes 1 now. "The end of this turn" is `.endOfTurn`.

| To say | Write |
|---|---|
| "if it moved 20+ feet straight toward the target", "or 2d8 if the swarm is Bloodied" | a packet with `needs := .if_ [.targetUpTo .large, .told .approached]`. Two packets that ask for opposite things are "or" (`.source`, `.notSource`, `.held`, `.notHeld`, …). A consequence of the hit asks the same with `occasions` |
| Advantage of one attack if the target is held, hurt, or in the first round | `Passive.edges : List Edge` with `[.made (.attack 0), .target .hurt]` |
| "it doesn't provoke an Opportunity Attack when it flies" | `Passive.slips := [.fly]` |
| it cannot make Opportunity Attacks, regain Hit Points, stand up | `bars := [.chasing]`, `[.healing]`, `[.standing]`, with `barsWith` if a condition brings it |
| a spell at somebody whom it cannot affect | nothing: `targetRequires` and `largerBy` of a *spell* make the target invalid, and the slot is gone. Of anything else they refuse it |
| the same creature more than once, two beams from level 5 on | `.creatures 4 (repeats := true)`, `tiers := [(0, 1), (5, 2)]`; "as many as your Charisma modifier": `most` |
| it is in a demiplane, in a stone, on the Ethereal Plane | `EffectKind.away` |
| "it has 100 Hit Points or fewer", tallies | guards `.target [.hpAtMost 100]`, `[.bearsTimes e 3]` with `stacks := true`; `Requirement.like`, `.unlike` |
| something done at once, without dice | `Op.deed`: `.slay`, `.settle made` (a save that is decided), `.stabilize`, `.divert` (a hit misses), `.leech`, `.restore`, `.share` |
| then something for *other* creatures, with a roll of its own, or for the caster | `Op.deed (.announce tag)`, and a forced answer to `.announced tag` with `aim := .each (.targetAnd (.inside z))` or `.self`. It comes also if the target is dead |
| the target of a spell does it, against the numbers of the caster | an action that announces, and an answer with `onBehalf` (DragonsBreath) |
| ends when its source is Incapacitated or at 0 Hit Points | `tethered := true` |
| 13 + Dexterity, at least 17 | `armorBase := some (13, [.dex])`, `armorFloor := some 17`; "who isn't wearing armor": `.unarmored` |
| its only Speed | `speed := { only := some (.fly, 2) }` |
| creatures of these types cannot give it these conditions | `wards`; Advantage to get rid of one that it has: `SaveShift.from_` |
| giving up Advantage for something | the caller says `@me:forgoes`, the answer asks for `.forgone` |
| Hit Points shared out among several | `pool := some (.levels 5)`, `.deed .share`, and the caller says `ogre:share-7` |
| "a creature that does not sleep", Blindsight | the caller says `exempt`: `.told .exempt`, `.untold .exempt` |
| two castings by two casters on one creature | `perSource := true` if both together do what one does. The translator sets it by itself |

### Words of wave 12

Their laws are in `Dnd/Holding.lean`, those about castings in `Dnd/Modifiers.lean`.

| To say | Write |
|---|---|
| "from one of two claws", "it can smother only one creature at a time" | `Weapon.grips := [{ by_ := effect.id, most := some 2 }]`: with both parts in use the attack can be aimed at whoever is held, and at nobody else |
| "it can't make this attack against the grappled target", "while attached, it can't make this attack" | `{ by_ := e, own := false }`; `{ by_ := e, most := some 1, own := false }` |
| a grapple that ends when the grappler is Incapacitated, that it lets go, that something moves them apart | `tethered := true`; the words `release goblin` and `torn-away goblin` cost nothing |
| it hangs on until it dies, also in its sleep | `clinging := true` |
| "it halves the damage it takes, and the target takes the same amount" | an answer to `.wouldTake` with `aim := .bearer attached.id`, `compulsory`, a price of `extras`, and `.deed (.split false)`. With `true` the target takes the rest (Shield Guardian) |
| at the start of *its* turns whoever it hangs on takes damage | forced, `.turnStarts`, `aim := .bearer attached.id` |
| taking it off, letting go of what is yours | `.deed (.detach [attached.id, …])`: one creature, the caller says which with `way-1`; `.deed (.release (.kind attached.id))` |
| Advantage, a packet or a guard for whoever it hangs on | `Circumstance.mine e`, `.notMine e` |
| "While Poisoned, the target has the Unconscious condition" | a second effect with `during := some poison.id`, `barsWith := some .poisoned`. Neither its conditions nor its numbers count without the first |
| "Failure by 5 or More" | guard `.failedBy 5` |
| checks to escape have Disadvantage | `Escape.modes` |
| two castings by two casters | `perSource := true`, always. Both lie there, and of the numbers one casting counts, the more potent or the newer (`Creature.counting`). An effect that has another id at another level says `sameAs` and `potency` |
| "any ongoing spell of level 3 or lower ends" | `.deed (.dispel none)`, then `.unravel a k` and `.deed (.dispel (some k))` for the others. Effects know their level by themselves; `ofSpell` if one spell puts several on a creature, `lingers := true` if the spell is over when it has done its work |
| one Reaction on every turn, a condition that it always has | on the sheet: `reactive := true`, `innate := [.invisible]` |
| "it can make one Bite attack against it" after a hit | an answer with `attack := some 0`, a price of `extras`, `Basic.weaponHit` |

What the caster sees of an invalid target is `State.glimpse`: "seems to save" if the spell does nothing after a success. The scenario runner prints it
behind `looks=`.

### Words of wave 13

| To say | Write |
|---|---|
| two casters, one creature, a save at the end of each turn | nothing: an answer with `onBehalf` comes once for each caster whose effect lies there, and its `endEffect` ends the effect of that one only (`Ctx.about`). Of castings that do not count, damage, healing and what stacks is left out (`Op.adds`) |
| two creatures hold one | `perSource := true`, as `Grapple.grappled`. `escape` is about one grapple: the newest, or the one that the caller means with `@ogre:meant`. `torn-away goblin @ogre:meant` ends that one, without a name all |
| it is no ongoing spell | `lingers := true`. Dispel Magic never ends it. The translator writes it for every effect of a module that casts no spell |
| what several can put on a creature | `perSource := true` and `sameAs` belong together (`allRules_oneSpell`). Without `perSource` an effect always counts (`Creature.counts_always`) |
| "a saving throw against an effect that applies the Charmed or Frightened condition" | `ReactionSpec.against := [.charmed, .frightened]` with `.saveFailed` |
| "cause the save to be rerolled, and the new roll has Advantage" | `Op.recast` |

## The oracle on one rule

```sh
export PATH="$HOME/.elan/bin:$PATH"
export ORACLE_ENGINE=<path to a built engine.mjs>
oracle/run.sh hold-person            # cases whose name starts so, 5 to 15 s
VERBOSE=1 oracle/run.sh hold-person  # both engines in their own words
```

Write one case where the rule works, one where an input is refused, and one for each number and
duration in the text (`oracle/README.md`, "Check a newly ported rule"). An attack of a stat block has the
word of its name, `claw goblin`, and `claw-again goblin` if a Multiattack owes it.

On `DIFF` look the rule up in `.references/srd-5.2.1/`. Either side can be wrong.
* Your data is wrong: fix it.
* The engine is wrong: do not copy the mistake. Record it with `known` in the case and as a finding.
* The adapter does not know a hole (`SKIP`): add an entry to `TABLE_FACTS` or `SAVES` in your branch only if
  your kickoff allows it. Otherwise report it.

Before you report: `./check.sh`, `./scenarios/run.sh`, and your cases.

## When a word is missing

Stop with that rule. Do not edit `Core`, `Step`, `Conditions` or any proof, and do not imitate the effect
with something that is only sometimes the same. Finish your other rules and report:

* the rule, its SRD section and the record in `packages/surface/content/`
* the sentence that cannot be said
* the smallest missing piece, as a type: "`Trigger` needs `droppedToZero`", "`Amount` needs half the
  target's level", and who else in your batch needs it
* which half of the rule works without it, if any, and that you left it out

Known to be missing:

* being asked again about an outcome that an answer has changed: no Shield against a miss that became a hit
* taking a use for another one that is limited in some other way than by a number (Metamagic)
* a legendary action after the turn of a creature that is dying. Nobody is asked there
* the parts of zones that the section above lists
* a higher Hit Point maximum for a while (Aid)
* something that comes when an effect ends (Haste)
* countering a spell that was cast as a Reaction
