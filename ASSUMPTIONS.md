# Modeling Assumptions

This document records choices required where the SRD is silent, ambiguous, or
does not define a boundary needed by the model. Each entry states the choice
and its SRD 5.2.1 basis or gap.

## A1: Spell invocation requires ability to act

**Assumption:** A spell invocation can spend its spell resource and start
Concentration only when the caster has Hit Points above 0 and can take the
required action.

**Rules basis / gap:** SRD 5.2.1 `rules-glossary.md`, Incapacitated and
Concentration; `spells.md`, Casting Time; and `playing-the-game.md`, Dropping to
0 Hit Points/Falling Unconscious, supply action, Concentration and zero-HP rules.
The SRD does not separately prohibit spending a slot when the required action
cannot be taken. This model extends those restrictions to slot expenditure and
starting Concentration.

## A2: Turn completion is a timing boundary

**Assumption:** Completing a creature's turn provides the boundary for effects
that occur at the end of that turn and for advancing Initiative.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Combat"
describes rounds and turns, and the SRD uses "at the end of your turn" as a
timing phrase throughout spell and feature descriptions. It does not define a
separate action for completing a turn. The boundary is a model timing
decision, not an additional player action.

## A4: A round is the model's smallest elapsed-time unit

**Assumption:** For rule-duration conversion, the model treats a round as a
six-second tick and does not represent sub-round elapsed time. Time-span
conversions count whole rounds without prorating a round based on initiative
position. A battle summary must not multiply the highest round reached by six:
that round can be incomplete, and the SRD's six seconds is approximate.

An effect that lasts some rounds ends with the last of them. On the first turn
of the next round only what the effect does as a turn starts still happens; that
turn has neither the additional action of a Haste that has ended nor the limits
of a Slow that has.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Combat"
says that a round represents about 6 seconds and that each participant takes a
turn during it. The SRD does not define partial-round elapsed-time accounting
for a turn-resolution model, so the model uses the round as its smallest clock
unit.

## A8: Two-Weapon Fighting uses melee weapons

**Assumption:** The model permits the Light-property extra attack only when
both weapons are Light melee weapons.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Light" permits an
extra attack with a different Light weapon, but does not say that the weapons
must be melee weapons. The melee-only restriction is therefore a deliberate
interpretation of that omission, not a quoted SRD requirement.

"Melee weapon" here is the weapon's category, not how the attack is made. A
Light Melee weapon thrown with the Thrown property (a Dagger) is still a Melee
weapon, so its thrown ranged attack can make or follow the extra attack.

## A17: Standing from Prone requires a nonzero movement expenditure

**Assumption:** Standing from Prone is unavailable when half the creature's
Speed, rounded down, is zero.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Prone" says
to spend movement equal to half Speed, rounded down, and separately says that
Speed 0 prevents righting. It does not say whether a Speed of 1, whose rounded
cost is zero, permits standing. The model interprets "spend" as requiring a
nonzero expenditure.

## A26: Stable recovery timers do not cross the battle handoff boundary

**Assumption:** A battle handoff may preserve a fresh Stable zero-Hit-Point
state, but it does not carry partially elapsed Stable recovery time across the
boundary. The Stable creature's calendar-time recovery remains owned by the
non-battle state that tracks that clock.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Stable" and
`.references/srd-5.2.1/playing-the-game.md`, "Damage and Healing" say that a
Stable creature at 0 Hit Points regains 1 Hit Point after 1d4 hours if it is
not healed. The SRD does not define how partially elapsed hours are projected
when a creature enters or leaves battle, so the handoff boundary is a model
choice.

## A27: Active Wild Shape does not cross the character-sheet handoff boundary

**Assumption:** A character-sheet handoff requires Wild Shape to have ended; an
active Beast form is not projected as durable character-sheet state. When the
table ends the battle or takes the Druid out of it, the form ends first (A183).

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 2:
Wild Shape" defines the form's duration and ending conditions, including the
option to leave it as a Bonus Action. The SRD does not define a protocol for
writing a durable character sheet while the character remains in Beast form,
so the handoff boundary requires reversion first.

## A33: Mid-combat roster and initiative changes are caller decisions

**Assumption:** Creatures may enter or leave the modeled combat at any time; an
arriving creature receives caller-supplied Initiative; creatures remain in the
initiative representation until the caller removes them. A summoned creature
uses an explicit summoning rule when one exists, otherwise its Initiative is
caller-supplied.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Combat"
says that participants roll Initiative at the beginning of combat and that the
Initiative order remains the same from round to round. The SRD does not define
mid-combat arrival, departure, or a universal summoning initiative procedure.
Those roster and ordering decisions are therefore outside the RAW-defined
combat sequence.

## A43: Scalar reductions on mixed damage are allocated proportionally

**Assumption:** A scalar reduction applied to a mixed-damage roll is allocated
proportionally among the pre-adjustment damage entries using largest-remainder
allocation.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Damage
Types" defines typed damage. `.references/srd-5.2.1/playing-the-game.md`,
"Resistance and Vulnerability" and its "Order of Application" subsection say
that adjustments are applied before Resistance and Vulnerability. The SRD does
not specify how one scalar adjustment is split among multiple damage types. The
allocation rule is a deterministic model choice and does not change the
ordering of the SRD's damage adjustments.

## A44: Stat Block Multiattack dispatch is a named-attack continuation

**Assumption:** Once a Stat Block Multiattack is selected, its named attack
dispatches remain the open Attack action. Until the dispatches are spent or the
turn ends, Movement (including Standing from Prone), voluntary Dropping Prone
between completed attacks, and turn completion remain available; unrelated
actions, Bonus Actions, spells, features and Legendary Actions are not part of
that continuation. A Reaction that the battle offers meanwhile, to a hit, to the
monster's movement or to a readied trigger the table reports, is resolved in
between, and the attacks left stay open. Where the Multiattack lets
the creature choose among named attacks ("using Slam or Rock Launch in any
combination"), each such attack is chosen when it is made, and it uses up one
of those choice occurrences.

**Rules basis / gap:** SRD 5.2.1 `monsters.md`, Multiattack, makes its listed
attacks and abilities part of the Attack action. `rules-glossary.md`, Attack and
Prone, and `playing-the-game.md`, Dropping Prone, supply between-attack movement,
standing and voluntary prone rules; Bonus Actions normally leaves their timing
to the creature. "Reactions" there lets a Reaction occur "on your turn or on
someone else's". The SRD supplies no replay/interleaving protocol for a partially
resolved named Multiattack, and no time at which its choices are made. The narrower continuation above is explicit model
policy, not a general RAW prohibition on Bonus Actions.

## A46: An owner's Long Rest does not restore a surviving retained companion

**Assumption:** A surviving retained Find Familiar-like companion is unchanged
by its owner's Long Rest, including Hit Points and Temporary Hit Points. A
Wild Companion familiar disappears when its owner finishes a Long Rest, and a
companion already disappeared at 0 Hit Points remains disappeared.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Long Rest"
and `.references/srd-5.2.1/playing-the-game.md`, "Temporary Hit Points" tie
restoration and Temporary Hit Point expiry to the creature that finishes the
rest. `.references/srd-5.2.1/classes.md`, "Level 2: Wild Companion"
explicitly says that this familiar disappears when the Druid finishes a Long
Rest. The SRD does not say that an ordinary familiar participates in its
owner's rest, so the retained companion remains unchanged.

## A47: Recasting a retained companion preserves its identity and carries Hit Points

**Assumption:** Recasting Find Familiar while a familiar exists changes that
familiar's form rather than creating another identity. A temporarily dismissed
familiar adopts the new form in its pocket dimension. Its owner can then use
the separate Magic action to recall it. A living or dismissed familiar carries
its Hit Points clamped to the new form's maximum and keeps
Temporary Hit Points; a familiar that disappeared at 0 Hit Points reappears
with the new form's full Hit Points and no Temporary Hit Points. The casting
route supplies the companion's protocol. Recasting or reappearing the same
familiar during an encounter carries its Reaction availability; changing form
or manifestation does not start the familiar's next turn.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`,
"Find Familiar" says that only one familiar can exist, that recasting causes
it to adopt a new eligible form, and that a familiar at 0 Hit Points reappears
after the spell is cast again. `.references/srd-5.2.1/classes.md`,
"Level 2: Wild Companion" defines a distinct route that casts Find Familiar
without Material components and makes the familiar Fey. Neither source explicitly
says where a temporarily dismissed familiar is after a form change. We apply the
spell's separate recall and form-change clauses to that case. Neither source
specifies Hit Point carry-over, reappearance Hit Points, Temporary Hit Points,
Reaction carry-over, or persistence of a casting route's companion protocol.
Those details are explicit model choices.

## A49: Enlarge/Reduce creature effects are target-exclusive

**Assumption:** For the creature-target branch of Enlarge/Reduce, a new casting
replaces the target's existing Enlarge/Reduce size-change effect, including when
it switches between Enlarge and Reduce. At most one such effect contributes
active Size, Strength roll modes, and attack damage adjustment for a target.

A size change that nobody concentrates on, such as a potion's or the one a
Glyph of Warding stored, isn't replaced. It stays stored under the newer one,
its time keeps running, and it applies again if the newer one ends first.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`,
"Combining Spell Effects" says that effects of the same spell cast multiple
times do not combine, and that the most recent effect applies when the castings
are equally potent. `.references/srd-5.2.1/spells.md`,
"Enlarge/Reduce" defines the distinct Enlarge and Reduce creature projections
but does not specify how opposite-mode castings are compared or how their
active projections transition, so the target-exclusive replacement rule is an
explicit model choice for that gap. The same section says of two overlapping
castings that "the effect continues until the duration of the second" ends, so
a minute's casting doesn't use up a potion that lasts for hours.

## A50: Mixed-damage Frenzy is a Table Decision

**Assumption:** A Strength-based Stat Block attack with multiple damage types
still triggers Frenzy. When its authored base damage components contain more
than one distinct damage type, the table chooses the extra Frenzy dice's type
from exactly those distinct types.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 3:
Frenzy" applies extra damage to the first target hit with a Strength-based
attack and says that the extra damage has the same type as the weapon or
Unarmed Strike used. The SRD does not select one type when a Stat Block attack
deals multiple damage types. The explicit Table Decision preserves the SRD's
same-type constraint without inferring an authored-order tie-breaker.

## A51: Hypnotic Pattern physical shake reachability is a Table Decision

**Assumption:** Ending Hypnotic Pattern by shaking an affected creature requires
an exact caller-supplied witness that the acting creature can physically shake
that affected creature at the time of the Action. The witness does not impose a
numeric distance and is bound to that actor-target pair.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`,
"Hypnotic Pattern" says that the effect ends for an affected creature if
someone else uses an Action to shake the creature out of its stupor. Unlike
`.references/srd-5.2.1/spells.md`, "Sleep," which explicitly
requires someone within 5 feet, Hypnotic Pattern specifies no distance or
general reachability procedure. Whether the acting creature can perform the
physical shake is therefore supplied by the Table without authoring a distance.

## A52: Command's Halt prevents Dropping Prone

**Assumption:** While Command's Halt applies on its turn, the target can't drop
Prone, even though its Speed isn't 0.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Command," says that
under Halt the target "doesn't move and takes no action or Bonus Action."
`.references/srd-5.2.1/playing-the-game.md`, "Dropping Prone," lets a creature
give itself the Prone condition "without using an action or any of your Speed,
but you can't do so if your Speed is 0." Halt doesn't set Speed to 0, and the
SRD doesn't say whether lowering yourself to the ground counts as moving. The
model reads "doesn't move" as covering any voluntary change of the target's
position, so Halt suppresses Drop Prone as it suppresses Movement and Stand from
Prone.

## A54: Graze fixes outgoing damage; Vulnerability doubles damage taken

**Assumption:** Graze's restriction fixes the attacker's outgoing damage at the
attack ability modifier, with a minimum of 0. The target then applies Immunity,
Resistance, and Vulnerability normally.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Graze," permits
increasing its damage only by increasing the ability modifier.
`.references/srd-5.2.1/playing-the-game.md`, "Order of Application," applies
Vulnerability after other damage adjustments and Resistance. The SRD does not
explicitly settle whether Graze's restriction also prevents that target-side
adjustment. This model applies the restriction to outgoing damage and permits
Vulnerability to double the damage taken by the target.

## A55: Different reroll sources may apply sequentially to the same die

**Assumption:** Different eligible sources may reroll the same die sequentially.
“Must use the new roll” forbids choosing the previous result, not another
eligible source replacing it. Each source retains its own limits.

**Rules basis / gap:** [Heroic Inspiration](.references/srd-5.2.1/rules-glossary.md#heroic-inspiration)
requires “you must use the new roll”; [Halfling Luck](.references/srd-5.2.1/character-origins.md#halfling)
uses the same requirement. Neither settles a subsequent reroll by another source.

[Source sequencing and repeat rejection](packages/battle-runtime/src/battle-reducer/d20-test-decision-sequence.ts) ·
[Sequential public-check witness](packages/battle-runtime/src/heroic-inspiration-d20-tests.test.ts).

## A57: A thrown weapon is not held with two hands for its damage

**Assumption:** A thrown attack with a Two-Handed or Versatile Melee weapon
doesn't use the attack damage die floor that a Melee weapon held with two
hands grants, whatever grip the loadout records.

**Rules basis / gap:** `.references/srd-5.2.1/feats.md`, "Great Weapon
Fighting" applies "when you roll damage for an attack you make with a Melee
weapon that you are holding with two hands". `.references/srd-5.2.1/equipment.md`,
"Thrown" makes the throw a ranged attack, and "Versatile" grants its two-handed
damage only "to make a melee attack". The SRD doesn't say whether a thrown
weapon counts as held with two hands when its damage is rolled. The model reads
the throw as releasing the weapon, so it is no longer held then.

## A60: The free object interaction belongs to the creature's own turn

**Assumption:** Battle offers the free object interaction only on the
creature's own turn, while it can act (it isn't Incapacitated), and not while
Command's Halt applies. The first interaction each turn is free unless the
table rules that the object needs an action; any other takes the Utilize
action. The free interaction isn't tied to a moment of the move or the action:
the table says when it happens. Off its turn a creature has no free
interaction, not even during readied movement, but Ready can hold an object
interaction as its readied action. Releasing it takes that readied Utilize
action, whatever the table rules about the object. Any other off-turn
interaction is the table's ruling, outside Battle's costs. Battle also leaves
reach to the table: it offers the pickup of a fallen weapon wherever the weapon
lies, and the caller takes it only when the table rules the creature can reach
it.

**Rules basis / gap:** SRD 5.2.1 `playing-the-game.md`, Your Turn, permits one
free object interaction during a move or action and charges Utilize for another.
`rules-glossary.md`, Ready, permits holding an action (including its lever
example) or movement; Incapacitated and `spells.md`, Command/Halt, restrict acting.
The SRD does not say whether an unable-to-act creature may interact while moving,
or whether a Reaction/readied move grants a free interaction. The model ties
free interaction to an own turn on which the creature can act and makes a
readied interaction consume only its held action. Reach and exceptional off-turn
interaction remain Table Decisions.

## A63: A weapon change after an attack comes before the next attack

**Assumption:** Each attack a character makes as part of its Attack action on
its own turn can equip or unequip one of the weapons it owns. The
change can come before the attack, carried on the attack itself, or after it.
A change after the attack must come before the character's next attack as part
of the Attack action. If that next attack carries its own change before its
roll, any change still left from the attack before it is gone. A Grapple or
Shove that takes the place of one of these attacks is such an attack too: it
can carry its own change before it, such as stowing a weapon to free the hand
a Grapple grabs with, or leave one after it, and it ends the window of the
attack before it. Other attacks, such as an off-hand attack with a Bonus
Action, or a Grapple or Shove with a Flurry of Blows Unarmed Strike, carry no
change and leave a change still left as it was. Preparing Ready grants no
weapon change; its held Grapple or Shove subject has no preparation-time change. Any change still left at the end of the turn is also gone.

A readied Attack is the Attack action taken with a Reaction when its trigger
occurs, so its one attack gets the one change too, on another creature's turn.
The reactor chooses it when releasing the readied attack: a change before the
attack, after which the readied attack must still be there, or a change after
it. A change after the attack is chosen before the roll, against the hands as
the attack will leave them. Battle makes it once the readied attack is over,
after any Reaction to its hit or damage, and only if the reactor can still
take actions, the required hand is free, and the weapon is still where the
change needs it. A Grapple that grabs with that hand can therefore prevent a
preselected equip after it; a resisted Grapple leaves that hand free. Where a weapon
dropped after the attack lands is asked when the attack is released. Preparing Ready grants no change, and no other Reaction attack, such
as an Opportunity Attack, carries one.

[Weapon custody and slot/grip admission](packages/battle-runtime/src/battle-reducer/owned-weapon-custody.ts)
implements equipment changes; [attack change windows](packages/battle-runtime/src/battle-reducer/attack-weapon-change.ts)
and [readied release](packages/battle-runtime/src/battle-reducer/readied-attack-weapon-change.ts)
own their sequencing. A60 retains the table's reachability decision.

**Rules basis / gap:** SRD 5.2.1 `rules-glossary.md`, Attack/Equipping and
Unequipping Weapons, grants a weapon change before or after each attack of that
action; Unarmed Strike includes Grapple/Shove and requires a free grappling hand.
Ready holds an action, while Opportunity Attack is one Reaction attack rather
than the Attack action. The SRD does not bound how long an after-attack change
may wait, choose a readied after-change's commitment point, or locate dropped
weapons. The model closes the window at the next attack of that action, commits
a readied after-change with release because its Reaction ends with the attack,
and asks the table where a dropped weapon lands.

**Temporary implementation restriction (not a rules assumption):** Battle
brings into the battle only owned weapons it can execute; one it can't stays
out, as if left behind. The object interaction that picks a fallen weapon up
puts back only a loadout weapon, into its own slot. The supported weapon-slot
restrictions are owned by
[Battle's implementation boundaries](packages/battle-runtime/README.md#weapon-slot-implementation-restrictions).
A change after a readied throw can't name the thrown weapon, which rests
wherever it lands. Wild Shape's equipment choice also includes carried spare
owned weapons; weapons already on the ground remain there.

## A58: Any weapon may be held with both hands

**Assumption:** A loadout's main weapon has a grip. Any weapon may take the
`two_handed` grip. A Two-Handed weapon needs that grip when attacking with it,
but may be held with the `one_handed` grip. A `two_handed` grip
occupies both hands, so the same loadout can't also hold a shield or an
off-hand weapon, and neither hand is free for a grapple or a held object. A
Versatile weapon deals its Versatile damage on a melee attack while it is held
with the `two_handed` grip.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Two-Handed"
says such a weapon "requires two hands when you attack with it", and
"Versatile" says the weapon "can be used with one or two hands" and deals its
Versatile damage "when used with two hands to make a melee attack". The SRD
says when two hands are required, not that any other weapon can't be held in
both.

The loadout's grip is the grip the weapon starts the battle with; A65 covers
changing it during the battle.

## A64: A stat block's ammunition attack needs no free hand

**Assumption:** Battle checks the free hand for loading only for a character's
Ammunition weapon. A stat block attack that spends ammunition is offered
whatever else the creature holds, as long as it carries the ammunition.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Ammunition,"
says drawing the ammunition is part of the attack and that "you need a free
hand to load a one-handed weapon." `.references/srd-5.2.1/monsters.md`,
"Ammunition and Ranged Attacks," says only that a monster carries the
ammunition it needs. A stat block lists its attacks, and sometimes its Gear,
such as the Spy's Hand Crossbow and Shortsword in
`.references/srd-5.2.1/monsters-A-Z.md`, but it never says what the creature
holds in each hand when it attacks. The SRD gives no fact to test the free
hand against, so Battle takes each stat block attack as usable as written.

## A65: A creature changes its weapon grip for free on its own turn

**Assumption:** During a battle, a character can change its held main weapon
between the `one_handed` and `two_handed` grips. The change costs no action,
Bonus Action, movement or object interaction. Battle offers it on the
creature's own turn while it can act (it isn't Incapacitated), including while
Command's Halt applies, since a change of grip is neither a move nor an action.
A `two_handed` grip needs the other hand free of any shield, off-hand weapon,
grapple or held object. A Two-Handed weapon may be held in one hand; attacking
with it requires its `two_handed` grip (A58).
Changing grip off the creature's turn is the table's ruling, outside Battle.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Versatile," says
the weapon "can be used with one or two hands" and deals its Versatile damage
"when used with two hands to make a melee attack." The SRD never says what
changing between one and two hands costs or when it can happen. It isn't
equipping or unequipping a weapon (`.references/srd-5.2.1/rules-glossary.md`,
"Attack [Action]"), since the weapon stays in hand, and nothing in "Your Turn"
(`.references/srd-5.2.1/playing-the-game.md`) charges for it. Battle adds no
cost the SRD doesn't state, and keeps the change to the creature's own turn,
as it does the free object interaction (A60).

## A59: A Chromatic Orb leap measures cover from the previous target

**Assumption:** When the orb leaps, the new target's cover against the new
attack roll is measured from the creature the orb leaps from, not from the
caster. The table supplies that degree on the leap's geometry fact; a new target
with Total Cover from the previous target can't be leapt to.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Chromatic Orb," says
the orb "leaps to a different target of your choice within 30 feet of the
target" and that you "make an attack roll against the new target," but not
where that attack originates. `.references/srd-5.2.1/playing-the-game.md`,
"Cover," says a target benefits from cover only "when an attack or other effect
originates on the opposite side of the cover." The model reads the leap as
travelling from the previous target, so the attack originates there.

## A61: A Prone Levitated creature can't move along a path

**Assumption:** A creature that is both Prone and the target of Levitate has no
movement along a path. It can still spend movement to right itself.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Prone,"
says: "Your only movement options are to crawl or to spend an amount of
movement equal to half your Speed (round down) to right yourself."
`.references/srd-5.2.1/spells.md`, "Levitate," says the target "can move only
by pushing or pulling against a fixed object or surface within reach ..., which
allows it to move as if it were climbing." Each rule names the only movement
the creature has, and the SRD doesn't say how they combine. The model applies
both limits, and no movement is both crawling and climbing, so every path is
refused while righting itself stays available.

## A62: A Jump spends its fixed movement whatever its path crosses

**Assumption:** A creature that jumps with the Jump spell spends exactly 10
feet of movement, even when its path crosses Difficult Terrain, a spell's
Difficult Terrain, or a Gust of Wind Line it moves closer through. The areas'
other effects, such as damage for each distance moved, still apply.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Jump," says the
creature "can jump up to 30 feet by spending 10 feet of movement," a fixed
spend rather than a cost per foot. `.references/srd-5.2.1/rules-glossary.md`,
"Long Jump," says only that landing in Difficult Terrain needs a DC 10
Dexterity (Acrobatics) check, so a jump doesn't pay Difficult Terrain's extra
foot for each foot it passes over. The SRD doesn't say whether a surcharge for
each foot moved, such as Gust of Wind's, changes the fixed spend. The model
treats every such surcharge alike and leaves the spend at 10 feet.

## A66: Cover adds after an AC floor

**Assumption:** A floor on a creature's AC, such as Barkskin's, applies to the
creature's own AC: its base calculation with its bonuses and penalties. The
bonus of the cover a target has against an attack adds after that floor.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Barkskin": "the
target has an Armor Class of 17 if its AC is lower than that." `.references/srd-5.2.1/rules-glossary.md`,
"Cover": Half Cover gives a "+2 bonus to AC" and Three-Quarters Cover a "+5
bonus to AC". The SRD doesn't say whether the floor compares the creature's AC
with or without the cover of one attack. Cover belongs to the attack's
geometry, not the creature, so the model adds it to the creature's AC after
the floor.

## A67: A d20 minimum applies to the d20 that stands

**Assumption:** Choose a d20 minimum once per check; it applies to the selected
d20 after every reroll.

**Rules basis / gap:** [Reliable Talent](.references/srd-5.2.1/classes.md#level-7-reliable-talent)
says “you can treat a d20 roll of 9 or lower as a 10.” The SRD does not order
this minimum against rerolls; this interpretation applies it to the final die.

[Counted die and modifier preservation](packages/battle-runtime/src/battle-reducer/d20-test-roll-reroll.ts) ·
[Minimum/reroll/added-dice composition](packages/battle-runtime/src/d20-minimum-added-dice-composition.test.ts).

## A68: Dice added to a failed D20 Test come after its rerolls

**Assumption:** Resolve rerolls before added dice. The roller chooses the order
of eligible added dice; result-dependent refunds use the final result with all
added dice.

**Rules basis / gap:** [Bardic Inspiration](.references/srd-5.2.1/classes.md#level-1-bardic-inspiration)
answers “when the creature fails a D20 Test”; [Tactical Mind](.references/srd-5.2.1/classes.md#level-2-tactical-mind)
says “If the check still fails, this use of Second Wind isn't expended.” Neither
orders these decisions against rerolls or another added die.

[Ordering guard](packages/battle-runtime/src/battle-reducer/d20-test-after-roll-decisions.ts) ·
[Final-result spend](packages/battle-runtime/src/battle-reducer/d20-test-feature-die.ts) ·
[Ordering and refund witnesses](packages/battle-runtime/src/failed-test-added-dice.test.ts).

## A69: A bonus to a Death Saving Throw counts toward 10 after the d20's 1 or 20

**Assumption:** Bonuses count toward the Death Saving Throw's success total,
but a natural 1 or 20 decides first. A later reroll replaces only the die and
retains bonuses. A natural 20 of a creature that can't regain Hit Points (the
Bone Devil's Infernal Sting, Chill Touch) counts as one success instead.

**Rules basis / gap:** [Death Saving Throws](.references/srd-5.2.1/playing-the-game.md#death-saving-throws)
says “If the roll is 10 or higher, you succeed” and separately names “on the d20”
for 1 and 20. [Indomitable](.references/srd-5.2.1/classes.md#level-9-indomitable)
grants “a bonus equal to your Fighter level.” The base rule does not say how a
bonus enters this otherwise bare roll, or whether a subsequent source keeps it.
A 20 is also “10 or higher”, so it still succeeds when its Hit Point can't be
regained.

[Natural-face precedence and bonus-preserving operations](packages/shared-algebras/src/death-saves-algebra.ts) ·
[Production Death Save/reroll witnesses](packages/battle-runtime/src/failed-saving-throw-reroll.test.ts) ·
[Added-die witnesses](packages/battle-runtime/src/failed-test-added-dice.test.ts).

## A70: A die added to a missed attack roll or failed ability check answers the result as it stands

**Assumption:** Failure for an added-die offer is the result after Reactions:
Shield or Cutting Words may turn a success into a failure that the roller can
answer with an eligible die.

**Rules basis / gap:** [Bardic Inspiration](.references/srd-5.2.1/classes.md#level-1-bardic-inspiration)
answers “when the creature fails a D20 Test”; [Shield](.references/srd-5.2.1/spells.md#shield)
applies “including against the triggering attack”, and
[Cutting Words](.references/srd-5.2.1/classes.md#level-3-cutting-words) can turn
a success into failure. The SRD does not explicitly locate the added-die offer
against that changed result.

[Offer-window guard](packages/battle-runtime/src/battle-reducer/d20-test-added-die.ts) ·
[Attack/Reaction and natural-face witnesses](packages/battle-runtime/src/attack-roll-added-dice.test.ts) ·
[Ability-check/Reaction witness](packages/battle-runtime/src/ability-check-cutting-words.test.ts).

## A72: Damage that Temporary Hit Points absorb at 0 Hit Points

**Assumption:** A creature at 0 Hit Points that takes damage suffers the Death
Saving Throw failure (two for a Critical Hit) even when its Temporary Hit
Points absorb all of that damage, and it dies if the whole damage equals or
exceeds its Hit Point maximum. The Temporary Hit Points still go first. A
Stable creature in that case stops being Stable.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Damage
at 0 Hit Points": "If you take any damage while you have 0 Hit Points, you
suffer a Death Saving Throw failure ... If the damage equals or exceeds your
Hit Point maximum, you die." "Lose Temporary Hit Points First": "If you have
Temporary Hit Points and take damage, those points are lost first", with the
example "if you have 5 Temporary Hit Points and take 7 damage". So damage that
Temporary Hit Points absorb is still damage taken. "Massive Damage" tests the
damage that remains, but only when damage reduces a creature to 0; the at-0
rule tests "the damage". The SRD doesn't state this interaction outright, so
the model reads the at-0 rule as written. The QNT owner is
`zero-hit-point-lifecycle.qnt:applyDamageToZeroHitPointCreature`.

## A73: A dead creature's turn passes without being taken

**Assumption:** A dead creature takes no turn. When its place in the
Initiative order comes up, its turn passes on its own: nothing is rolled,
saved or chosen for it, but whatever lasts until the start or the end of its
turn still ends then. It keeps its place in the order, so a creature that
returns to life takes its turns there again. The opening turn skips dead
participants. When a resolved action or turn occurrence leaves the current
actor dead, the engine passes the rest of that turn and advances to the next
living participant. When no participant is alive, the order stays where it is,
no turn action is offered, and the table decides when the battle ends.

**Rules basis / gap:** SRD 5.2.1 `playing-the-game.md`, Take Turns and
Initiative Order, retains participant order across rounds; `rules-glossary.md`,
Dead, allows returning to life, while Object describes nonliving things. These
sources do not settle whether a dead creature remains a turn-taking participant
or who ends combat when nobody is alive. The policy above preserves its place
and expiry boundaries without offering decisions, and leaves ending combat to
the table.

## A75: Careful Spell's automatic success overrides a condition's automatic failure

**Assumption:** Careful Spell's automatic success takes precedence over a
condition's automatic Strength or Dexterity Saving Throw failure.

**Rules basis / gap:** [Careful Spell](.references/srd-5.2.1/classes.md#careful-spell)
says “A chosen creature automatically succeeds on its saving throw against the spell”.
[Paralyzed](.references/srd-5.2.1/rules-glossary.md#paralyzed-condition), Petrified,
Stunned and Unconscious say “You automatically fail Strength and Dexterity saving throws.”
The SRD does not order these automatic outcomes; the chosen reading treats
this spell-specific protection as the exception.
[Blight](.references/srd-5.2.1/spells.md#blight) says “A Plant creature automatically
fails the save.” Careful Spell's success wins over that failure too: Careful Spell
is the casting's own exception to what the spell does, as it is to its damage.
Sculpt Spells reads the same (A164).

[Automatic-success precedence](packages/battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts) ·
[Protected/unprotected Unconscious-target witness](packages/battle-runtime/src/battle-runtime-metamagic-resource.test.ts) ·
[Protected Plant witness](packages/battle-runtime/src/unit-profile-admission-blight.test.ts).

## A76: A size an ongoing feature sets comes before a spell's size change

**Assumption:** While an ongoing feature sets its creature's size, such as
the Goliath's Large Form, that size replaces the creature's own size. A
spell that makes the creature one size category larger or smaller, such as
Enlarge/Reduce, then changes that set size. So an enlarged Goliath in Large
Form is Huge, and a reduced one is Medium. When the feature ends, the spell's
change applies to the creature's own size again. The question whether the
creature's space is big enough asks about the size it would end up with.

**Rules basis / gap:** SRD 5.2.1 `character-origins.md`, Goliath/Large Form,
sets Size to Large in sufficient space; `spells.md`, Enlarge/Reduce, changes
Size by a category. The SRD does not order them. Applying the relative change
after the set size preserves both effects; applying the setter last would
cancel the spell. [Runtime size composition](packages/battle-runtime/src/battle-reducer/druid-wild-shape.ts)
and [formal size composition](packages/shared-algebras/proofs/rule-core/ongoing-feature-size-change-core.qnt)
own the projection.

## A77: A Wild Shape form ends a species trait's ongoing feature

**Assumption:** When a creature takes a Wild Shape form, an ongoing feature
that one of its species traits started, such as the Goliath's Large Form, ends
with all of its effects: its size, Speed bonus and Advantage. The trait can't
be started while the creature is in a form. An ongoing feature that a class
feature started, such as Rage, is unaffected.

**Rules basis / gap:** SRD 5.2.1 `classes.md`, Wild Shape/Game Statistics,
lists retained statistics, class features, languages and feats, but not species
traits. It does not settle an already-running species trait effect. The model
ends rather than pauses it, so reversion does not restore that effect; class
features remain retained. [Ongoing-feature retention](packages/battle-runtime/src/battle-reducer/creature-state-queries.ts)
owns the runtime projection.

## A78: A feature die on any ability check or saving throw is asked with the other added dice

**Assumption:** A feature die usable after seeing a roll, such as Dark One's Own
Luck, is offered after rerolls alongside the other added dice. Another added
die changes the roll on which an unused source may decide again.

**Rules basis / gap:** [Dark One's Own Luck](.references/srd-5.2.1/classes.md#level-6-dark-ones-own-luck)
permits use “after seeing the roll but before any of the roll's effects occur”
and “no more than once per roll.” It does not order this choice against rerolls
or other added dice; the reading follows A68's sequence.

[Offer windows and source reuse](packages/battle-runtime/src/battle-reducer/d20-test-added-die.ts) ·
[Sequential source decisions](packages/battle-runtime/src/battle-reducer/d20-test-decision-sequence.ts) ·
[Use spending](packages/battle-runtime/src/battle-reducer/d20-test-feature-die.ts) ·
[Successful/failed checks, saves and Death Saves](packages/battle-runtime/src/failed-test-added-dice.test.ts).

## A79: One casting of a spell applies at a time, and potency is the average

**Assumption:** A roll modifier effect carries the spell it comes from. Of
the castings of one spell on a creature, only one applies at a time: the
most potent, or the most recent of equally potent castings, whatever rolls
each reaches. The castings combine before any roll is matched, so a Guidance
cast for Perception after a Guidance cast for Stealth stops the Stealth one,
and Stealth checks get no Guidance while both last. Potency is the size of
the average the effect adds: a flat amount, or the average of its dice.
Every casting stays on the creature until it ends, so the other casting
applies once the one that applied ends. The spell is the spell record the
casting comes from, whoever casts it and whether from a character's
spellcasting or a Stat Block.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects": "the effects of the same spell cast multiple times don't combine.
Instead, the most potent effect—such as the highest bonus—from those castings
applies while their durations overlap. The most recent effect applies if the
castings are equally potent and their durations overlap." The SRD gives a
bonus as its example of potency but doesn't say how dice compare with each
other or with a flat number, nor whether castings whose effects differ (one
spell's choice of skill) combine everywhere or only on the rolls they share.
The model compares averages, and reads "their durations overlap" as the
only condition, so the castings combine everywhere.

## A80: Exhaustion leaves Passive Perception, and only returning to life changes its level in a battle

**Assumption:** Exhaustion's penalty applies to the D20 Test roll, so it is a
term on every attack roll, saving throw and ability check, Death Saving
Throws among them, but not on Passive Perception, which is a score and not a
roll. A creature keeps the Exhaustion level it starts the battle with until it
returns to life from death, with 1 fewer level; no other battle procedure gives
or removes one. A Character Sheet at level 6 is
refused at the battle handoff, since its death of Exhaustion has no lifecycle
state for the battle to start from.

**Rules basis / gap:** SRD 5.2.1 `rules-glossary.md`, Exhaustion, penalizes
the D20 Test roll and makes level 6 fatal. Passive Perception is a score derived
from the check bonus with an explicit Advantage adjustment. The SRD does not
say whether a roll penalty changes that score or how death from Exhaustion
enters battle. The model therefore leaves the score unchanged and refuses the
unsupported lethal handoff. The glossary's "Dead" gives the level lost on
returning to life.

## A81: A numeric spell effect is as potent as the size of its change

**Assumption:** Castings of one spell combine for each kind of numeric
effect on its own: an Armor Class bonus, a Speed change in feet, a Speed
ratio and a hit point maximum increase. An Armor Class bonus and a hit point
maximum increase are as potent as their amount. A Speed change in feet is as
potent as the feet it adds or removes, so a reduction compares by its size. A
Speed ratio is as potent as the factor it changes Speed by, up or down, so
doubling and halving are equally potent, and every Speed 0 is as potent as
another. Of equally potent castings the most recent applies, as in A79.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects": "the most potent effect—such as the highest bonus—from those
castings applies while their durations overlap." The SRD gives the highest
bonus as its example, but doesn't say how a penalty or a ratio compares, and
one spell's castings only differ in amount when cast at different levels.

## A82: Each Stunning Strike halves a creature's Speed

**Assumption:** A creature that succeeds on its save against two Stunning
Strikes, from two monks, has its Speed halved by each while both last, so a
Speed of 40 feet becomes 10 feet. When one ends, the other still halves it.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Stunning
Strike": "On a successful save, the target's Speed is halved until the start
of your next turn". `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects", covers castings of one spell only, and the SRD has no such rule for
two uses of one feature on the same creature. Hamstring Blow ("only one
Hamstring Blow at a time—the most recent one") and Slow ("the Speed reduction
doesn't exceed 10 feet") each state their own overlap; Stunning Strike states
none, so the model applies each halving.

## A83: A condition a creature becomes immune to is suppressed, not ended

**Assumption:** When a creature that already has a condition gains Immunity to
it, the condition stops affecting the creature while the Immunity lasts, and
affects it again when the Immunity ends if nothing has ended the condition in
the meantime. A condition the creature is immune to when it would be applied
is never applied.

**Rules basis / gap:** SRD 5.2.1 `rules-glossary.md`, Immunity, says an immune
condition has no effect, but does not say gaining Immunity ends an existing
condition. Condition delegates ending to specific rules. The model suppresses
its effects without ending it; application-time immunity still prevents
application.

## A84: Cutting Words can target the Bard's own successful ability check

**Assumption:** Cutting Words may target the Bard's own successful Ability Check.

**Rules basis / gap:** The feature describes distracting and confusing “others”,
then gives the trigger as “a creature that you can see within 60 feet of yourself”.
The Bard is a creature within that distance of themselves; this reading uses
the trigger to determine eligibility.
[SRD 5.2.1, Cutting Words](.references/srd-5.2.1/classes.md#level-3-cutting-words).

[Visibility/range eligibility](packages/battle-runtime/src/battle-reducer/reaction-modifiers.ts) ·
[Sighted, Blinded, self and observer witnesses](packages/battle-runtime/src/ability-check-cutting-words.test.ts).

## A85: A Concentration spell whose effects have all ended ends the caster's Concentration

**Assumption:** When every effect of a spell that requires Concentration has
ended on every creature, for example when each target of Sleep, Hypnotic
Pattern or Hideous Laughter has been woken, shaken or has saved, the caster's
Concentration on that spell ends too.

**Rules basis / gap:** SRD 5.2.1 `rules-glossary.md`, Concentration, gives
break conditions and voluntary ending, but does not settle a spell with no
remaining effects. The model ends Concentration because nothing remains to
concentrate on.

## A86: Mixed damage after a failed Deflect Attacks redirect save is a Table Decision

**Assumption:** When the original hit dealt multiple damage types and the
redirect target fails its saving throw, the table chooses the redirected
damage type from the original hit's distinct, positive damage components.

**Rules basis / gap:** SRD 5.2.1, `classes.md`, Level 3 Deflect Attacks
requires the redirected damage to be the same type dealt by the attack
and gives one damage amount. It does not select a type when the hit
dealt several. The table supplies the choice from types actually dealt;
the hit's component order supplies no tie-breaker.

## A87: Superior Hunter's Prey checks sight and distance when the first damage triggers it

The feature allows the Hunter to choose a different creature they can see
within 30 feet of the creature just damaged (SRD 5.2.1, `classes.md:6833–6835`).
A Reaction immediately follows its trigger (SRD 5.2.1,
`playing-the-game.md:693–697`). The rules leave open whether the secondary
choice must be requalified after a Reaction to the first damage. Resolve sight
and distance together at the first damage. The accepted choice survives the
first damage's Reaction, provided the chosen creature is still in play when
the secondary damage can be applied.

## A88: The turn's creature orders the uses at an attack's Outcome Point, and each is decided when its turn comes

The Outcome Point determines which uses are offered. Each chosen use resolves
against the state left by the earlier steps.

At a weapon attack's hit, the attack's damage is one of the things that happen
at the same time, so it is ordered with the uses: a hit with one offered use
asks for an order too, and a hit with none asks for none. The uses ordered
before the damage run before it is dealt; the uses ordered after it are
decided once it is dealt, each when its turn comes. A use whose owner, or a
creature it acts on, is dead by then is skipped; a creature dying at 0 Hit
Points is still alive. Brutal Strike's extra die stays part of the attack's
damage roll, not a separate thing in the order. Likewise a use that joins the
damage (Sneak Attack's or Colossus Slayer's dice, or Savage Attacker's second
roll of the weapon's damage dice) is part of the damage, not a thing in the
order: so a hit whose only use is one of these asks for no order. Each such
use is decided when the damage's turn comes, after the uses ordered before the
damage have run, and the ones taken shape the damage roll. A spell cast as the
attack hits whose damage joins the attack's (Divine Smite, Searing Smite,
Shining Smite) is such a use too: it is cast when the damage's turn comes. A
spell cast as the attack hits that acts on the creature hit without adding
damage (Ensnaring Strike) is a thing in the order like the hit's other
effects, cast when its turn comes. One spell of either kind at most is cast at
a hit. Cleave's and Horde
Breaker's extra attack is one of the things too: it always comes after the
damage, with the uses ordered there, and a hit offering both asks for their
order. An extra attack whose owner is dead by its turn is skipped; the
creature it attacks is chosen when its turn comes. The saving throw a Stat
Block attack's hit calls for always comes after the damage too (A118). Slow,
whose trigger needs the damage dealt, comes after the whole set.

**Rules basis / gap:** [Simultaneous Effects](.references/srd-5.2.1/rules-glossary.md#simultaneous-effects)
lets the person whose turn it is order things happening at the same time.
It does not say when optional uses are committed, whether the attack's damage
joins the order, or where Cleave and Horde Breaker's extra attacks fall. This
model asks each owner when its use comes up and orders damage with hit effects.
Brutal Strike, Sneak Attack, Colossus Slayer and Savage Attacker modify that
damage roll rather than becoming separate ordered things.

Divine Smite, Searing Smite and Shining Smite add damage from the attack
([local spell rules](.references/srd-5.2.1/spells.md)), so their Bonus Action
casting is decided with the damage roll. Ensnaring Strike instead acts on the
creature hit without adding damage and is ordered with the other hit effects.
One Bonus Action permits at most one such spell at the hit. These are the
spell-casting cases of the same ordering decision, not a separate order.

[Cleave](.references/srd-5.2.1/equipment.md#mastery-properties) and
[Horde Breaker](.references/srd-5.2.1/classes.md#level-3-hunters-prey)
grant another attack. Although Simultaneous Effects would allow ordering one
before the first attack's damage, this model requires the first damage before
another attack. The SRD does not settle a pending use whose target or owner
dies. [Dead](.references/srd-5.2.1/rules-glossary.md#dead) says the creature has
no Hit Points; this model skips such uses rather than offering a corpse choice.
The quoted feature mechanics are owned by local `classes.md` (Brutal Strike,
Sneak Attack, Colossus Slayer, Horde Breaker), `feats.md` (Savage Attacker),
and `equipment.md` (Cleave); their effects remain unchanged here.

[Triggered-use sequencing](packages/battle-runtime/src/battle-reducer/triggered-use-stage.ts) ·
[Damage-roll uses](packages/battle-runtime/src/battle-reducer/attack-hit-uses.ts) ·
[Existing order witnesses](packages/battle-runtime/src/battle-runtime-triggered-use-order.test.ts).

## A89: Punch and Grab out of reach after an earlier use's move is spent without a grapple

**Rules basis / gap:** `.references/srd-5.2.1/feats.md`, Punch and Grab: "you
can use both the Damage and the Grapple option. You can use this benefit only
once per turn." `.references/srd-5.2.1/rules-glossary.md`, Unarmed Strike: a
melee attack that grapples "a target within 5 feet of you"; Grappling: the
condition "also ends if the distance between the Grappled target and the
grappler exceeds the grapple's range". The rules don't say whether a Grapple
option whose target is already out of reach is used up, or grapples and ends
at once. The model spends the benefit when its owner chooses it, so a choice
that turns out to have no target within reach is still the turn's one use.

If an earlier use moves or pushes the attacker or target, ask for fresh Table
reach facts. If those facts put the target out of reach when Punch and Grab is
chosen, spend the benefit without a saving throw or applying Grappled. The
[combined-use witness](packages/battle-runtime/src/battle-runtime-class-action-features.test.ts)
exercises that branch.

## A90: A Reaction to a step of a hit's order comes right after that step

**Assumption:** When something that happens at a weapon attack's hit triggers
a Reaction, the Reaction is offered as soon as that thing has happened, before
the next thing in the hit's order (A88). The damage is one such step: a
Reaction to it (for example Hellish Rebuke) comes before the uses the order put
after the damage and before Slow. A use is another: a creature failing the
saving throw of Stunning Strike, Topple, Open Hand Technique or Punch and
Grab's grapple, or one a Stat Block attack's hit calls for (A118), is the trigger
of a Reaction readied for a failed save, which comes before the next thing in the order, the damage too when the use was
ordered before it. A Cunning Strike effect "occurs immediately after the
attack's damage is dealt" (`.references/srd-5.2.1/classes.md`, "Cunning
Strike"), so it goes with the damage step, before a Reaction to the damage: a
creature failing its save is the trigger of a Reaction readied for a failed
save, which comes right after the effect and before a Reaction to the damage.
Casting a spell at the hit (A88) is the trigger of Counterspell
and of a spell readied for a casting, offered when the spell's turn comes (for
a spell whose damage joins the attack's, the damage's turn), before the spell
takes effect (Counterspell) or once it is cast (the readied spell). A countered
spell has no effect, its Bonus Action is wasted and its Spell Slot isn't
expended: a smite adds no damage, and the attack's damage is dealt without it;
Ensnaring Strike's target makes no save. Ensnaring Strike's target fails its
save while the spell is being cast, so a Reaction readied for a failed save
comes after the casting is done and its own readied-spell window has closed. The rest of the order is then decided, each use when its
turn comes, on the battle as the Reaction left it: a use whose owner or target
is dead by then is skipped (A88). The attack roll, its hit and Critical Hit,
and what the hit offers its damage stay as they were when the roll was made,
and the damage is still dealt when its turn comes, also to a target the
Reaction dropped to 0 Hit Points or killed. Cleave and Horde Breaker take their
chosen places among the effects ordered after the damage. The same Reaction
timing to the damage applies to a Reaction attack's hit, such as an
Opportunity Attack. The model opens a window at a use's step only at the hit
of an attack that is not itself a Reaction attack or a follow-up attack
(Cleave's, Horde Breaker's); at those, a failed save from a use opens none.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`,
"Reactions": "A Reaction is an instant response to a trigger of some kind,
which can occur on your turn or on someone else's." Hellish Rebuke is cast "in
response to taking damage" (`.references/srd-5.2.1/spells.md`, "Hellish
Rebuke"), and Slow needs the damage dealt ("If you hit a creature with this
weapon and deal damage to it", `.references/srd-5.2.1/equipment.md`, "Slow").
The rules don't say whether a Reaction to one of the things that happen when
the attack hits waits for the others. The model reads "instant" as right after
the thing that triggered it, so the Reaction comes before anything ordered
after that thing. The attack roll was made before any of them, so a Reaction
or an earlier use (a Stunned or Prone target) doesn't change what the roll
was or whether it hit, and the hit's damage, one of the things that happen
when it hits, is dealt in its turn whatever the Reaction did. Counterspell
interrupts "a creature in the process of casting a spell", and on a failed
save "the spell dissipates with no effect, and the action, Bonus Action, or
Reaction used to cast it is wasted. If that spell was cast with a spell slot,
the slot isn't expended" (`.references/srd-5.2.1/spells.md`, "Counterspell"):
a countered smite's extra damage never joins the attack's, while the attack's
own damage, which the smite didn't cause, is still dealt.

## A93: Wild Resurgence's level 1 Spell Slot is an extra slot that vanishes on a Long Rest

**Assumption:** When a Druid expends a Wild Shape use to "give yourself a level 1
spell slot", the Druid gains a created level 1 Spell Slot on top of the ordinary
maximum, even when no level 1 slot is expended. Like a slot Font of Magic
creates, it vanishes when the Druid finishes a Long Rest.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 5: Wild
Resurgence": "you can expend one use of Wild Shape (no action required) to give
yourself a level 1 spell slot, but you can't do so again until you finish a Long
Rest." Unlike Font of Inspiration's "regain one expended use", the text says
"give", not "regain", and names no expended slot, so the model creates a slot.
The rules don't say when a given slot goes away. "Finishing a Long Rest
restores any expended spell slots" ("Spell Slots",
`.references/srd-5.2.1/spells.md`), and "Any spell slot you create with this
feature vanishes when you finish a Long Rest" (`classes.md`, "Font of Magic"),
so the model ends a given slot there too.

[Created slot and Long Rest lockout](packages/character-sheet-runtime/src/resource-exchange.ts) ·
[Wild Resurgence witnesses](packages/character-sheet-runtime/src/druid-wild-resurgence.test.ts).

## A91: Potent Spellcasting adds to a cantrip's own damage, not to a weapon attack the cantrip changes

Blessed Strikes and Elemental Fury's Potent Spellcasting adds the Wisdom
modifier "to the damage you deal with any Cleric cantrip" or "any Druid
cantrip" (SRD 5.2.1, `classes.md:2245`, `classes.md:3610`). Shillelagh changes
the attack and damage rolls of "melee attacks using that weapon"
(`spells.md`, "Shillelagh"). The rules don't say whether such an attack's
damage is damage dealt with the cantrip. The model reads it as damage dealt
with the weapon: the modifier is added only to the damage rolls a cantrip
makes itself, cast through that class's spellcasting.

## A92: Improved Blessed Strikes grants its Temporary Hit Points once per cast, and only for damage above 0

Potent Spellcasting at Cleric level 14: "When you cast a Cleric cantrip and
deal damage to a creature with it, you can give vitality to yourself or
another creature within 60 feet of yourself, granting a number of Temporary
Hit Points equal to twice your Wisdom modifier" (SRD 5.2.1,
`classes.md:2257`). The rules don't say what happens when one cast damages
several creatures (Word of Radiance), or deals 0 damage. The model grants once
per cast, whatever the number of creatures damaged, and grants nothing when the
cast deals no damage above 0 to any creature.

## A94: Empowered Spell and Seeking Spell don't count toward the Metamagic options per spell

**Assumption:** A spell can use one Metamagic option, or two while Sorcery
Incarnate's Innate Sorcery is active, not counting Empowered Spell and Seeking
Spell. Either of those can be added to a spell that already used the most
other options it can, so a spell can use up to three options, or four while
Innate Sorcery is active.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 2:
Metamagic": "You can use only one Metamagic option on a spell when you cast it
unless otherwise noted in one of those options." Empowered Spell and Seeking
Spell each say "You can use [it] even if you've already used a different
Metamagic option during the casting of the spell." "Level 7: Sorcery
Incarnate": "while your Innate Sorcery feature is active, you can use up to two
of your Metamagic options on each spell you cast." The rules don't say whether
the two exceptions also apply once the raised limit is reached, or whether they
apply together. Each exception is written as permission to add itself after any
different option, so the model applies both, at any limit.

[Metamagic options per spell](packages/battle-runtime/src/battle-reducer/metamagic.ts) ·
[Limit while Innate Sorcery is active](packages/battle-runtime/src/battle-reducer/ongoing-feature-augment.ts).

## A97: A creature in several Auras of Protection keeps the one it chose until it chooses again

**Assumption:** A creature that benefits from an Aura of Protection keeps
benefiting from the aura it chose until it chooses another, which it may do at
any time while in them. A Paladin benefits from its own aura until it chooses
another Paladin's. Choosing one aura ends the benefit of every other aura of
that feature for that creature.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 6: Aura of
Protection": "If another Paladin is present, a creature can benefit from only
one Aura of Protection at a time; the creature chooses which aura while in
them." The rules don't say when the choice is made, how long it lasts, or which
aura a Paladin benefits from before it chooses. The model treats the choice as
standing until changed and starts each Paladin in its own aura, since "You and
your allies in the aura gain a bonus" gives the Paladin its own aura's bonus.
The battle doesn't measure Emanations: the table reports which creatures
benefit from each aura, and a creature reported in one aura leaves the others.

[Aura membership](packages/battle-runtime/src/battle-reducer/emanation-aura-membership.ts) ·
[Aura bonus](packages/battle-runtime/src/battle-reducer/emanation-aura.ts) ·
[Aura report](packages/battle-runtime/src/battle-reducer/emanation-aura-report.ts).

## A98: An aura's own Immunities don't decide whether the aura is active

**Assumption:** Whether an Emanation aura is active reads its origin's
conditions apart from the Immunities that auras give. A Paladin whose
Incapacitated condition comes from being Charmed (as by Hypnotic Pattern)
doesn't make its Aura of Protection active again through its own Aura of
Devotion: the aura is inactive, so it gives no Immunity to Charmed. This
holds even when another Paladin's active aura gives the Paladin that
Immunity: the Charmed condition then has no effect on the Paladin itself, but
its own aura stays inactive until the stored Incapacitated cause ends.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 6: Aura of
Protection": "The aura is inactive while you have the Incapacitated
condition." "Level 7: Aura of Devotion": "You and your allies have Immunity to
the Charmed condition while in your Aura of Protection." Read together, the
aura's activity and its Immunity depend on each other when the Paladin's
Incapacitated condition comes from Charmed; the rules don't say which applies
first, and with two Paladins each aura's activity could hang on the other's.
The model settles every such loop the same way: it decides whether an aura is
active from its origin's conditions without any aura's Immunity, so an
inactive aura never switches itself or another back on.

[Aura activity](packages/battle-runtime/src/battle-reducer/emanation-aura-membership.ts) ·
[Combatant conditions](packages/battle-runtime/src/battle-reducer/combatant-conditions.ts).

## A99: Casting Spirit Guardians doesn't make creatures already in the Emanation save

**Assumption:** A creature that is in Spirit Guardians' Emanation when the
spell is cast makes no save then. Its first save comes when the Emanation
enters its space, when it enters the Emanation, or when it ends its turn
there.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Spirit
Guardians": "whenever the Emanation enters a creature's space and whenever a
creature enters the Emanation or ends its turn there, the creature must make a
Wisdom saving throw." Unlike spells that call for a save when the area appears
(Cloudkill: "Each creature in the Sphere makes a Constitution saving throw"),
the text names no save at casting, and an Emanation that appears around a creature arguably doesn't
"enter" its space. The model reads the triggers as listed and offers no
appearance save.

[Moving Emanation saves](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts).

## A100: Spirit Guardians' halved Speed doubles what each foot costs a member

**Assumption:** While the table reports a creature in Spirit Guardians'
Emanation, each foot it moves costs 2 feet of its movement: the whole price of
that foot (with Difficult Terrain, crawling and other extra costs) is doubled.
Its Speed itself doesn't change. So the movement it has left halves when it
enters and doubles again when it leaves: a creature with Speed 30 that moved
20 feet before entering can move 5 more feet inside. The table reports
membership between moves, so it splits a move at the Emanation's edge.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Spirit
Guardians": "Any other creature's Speed is halved in the Emanation";
`.references/srd-5.2.1/playing-the-game.md`, "Movement and Position": "you
deduct the distance of each part of your move from it until it is used up or
until you are done moving". The rules don't say how a Speed that is halved
only inside an area combines with movement already spent or with leaving the
area mid-turn. Reading Speed as the movement a creature has left, the model
halves what is left by doubling the price of each foot moved while a member,
which also leaves a creature that steps out with the movement it hadn't used
(owner ruling, 2026-12-17). The battle doesn't measure the Emanation: the
table reports its members (A97).

[Emanation movement cost](packages/battle-runtime/src/battle-reducer/movement-path.ts) ·
[Emanation members](packages/battle-runtime/src/battle-reducer/emanation-aura-membership.ts).

## A95: Elemental Affinity's modifier goes on any one damage roll of a casting, after Transmuted Spell

**Assumption:** Elemental Affinity's Charisma modifier can be added to one
damage roll of a spell's casting, when the spell deals the chosen damage type
at that point. A Transmuted Spell that changes the spell's damage to the
chosen type counts. Any damage roll of the casting qualifies, including a
lasting spell's rolls on later turns (Heat Metal's repeated damage, Acid
Arrow's end-of-turn damage, each save damage roll of Cloudkill's area, and
each exhalation Dragon's Breath grants, though the creature it touched
exhales), but only one: once a roll of the casting takes
the modifier, its other rolls don't offer it. A spell's damage added to a
weapon attack's damage roll is a damage roll of that spell too (a smite's,
Divine Favor's, Hex's, Conjure Minor Elementals' extra damage): one attack's
damage roll may carry two castings' rolls, such as a smite's and Conjure Minor
Elementals', each offering its own casting's modifier. A spell that makes the
weapon attack (True Strike) doesn't take the modifier for the rolls of the
other spells on it. The same holds for a spell attack's hit: Fire Bolt's roll
carrying Conjure Minor Elementals' extra damage offers each casting's modifier
on its own roll, and each ray of Scorching Ray offers the Emanation's until one
ray's extra damage takes it. A readied spell counts when it is released.
Spiritual Weapon's attacks are damage rolls of the casting that created the
force: the attack made as it is cast and each later turn's attack, so once one
of them takes the modifier, the others don't offer it. A spell condition's
start-of-turn damage (Ensnaring Strike's, while the target is Restrained)
belongs to the casting that gave the condition, on the turn it was cast.
A triggered Glyph of Warding's explosive rune is a damage roll of the casting
that created the glyph, with the damage type chosen then; the rune ends the
spell, so it is that casting's only roll. Empowered Evocation's Intelligence
modifier ("one damage roll of that spell") goes on the same rolls, its one use
counted apart from Elemental Affinity's; Glyph of Warding, an Abjuration spell,
never qualifies.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 6: Elemental
Affinity": "when you cast a spell that deals damage of that type, you can add
your Charisma modifier to one damage roll of that spell." "Transmuted Spell":
"When you cast a spell that deals a type of damage from the following list, you
can spend 1 Sorcery Point to change that damage type to one of the other listed
types". The rules don't say whether a type changed during the casting counts,
or whether "one damage roll of that spell" includes damage the spell rolls on
later turns. The model reads "that spell" as the casting: any one of its damage
rolls, on its casting turn or later, with the damage type the spell then deals.

[Offered modifiers and their resolution](packages/battle-runtime/src/battle-reducer/spell-damage-roll-ability-modifier.ts);
[each casting's use](packages/battle-runtime/src/battle-reducer/spell-damage-roll-ability-modifier-uses.ts);
[a weapon attack's spell rolls](packages/battle-runtime/src/battle-reducer/attack-spell-damage-roll-ability-modifier.ts);
[a spell attack's spell rolls](packages/battle-runtime/src/battle-reducer/spell-attack-rider-damage-roll-ability-modifier.ts);
[a glyph's explosive rune](packages/battle-runtime/src/battle-reducer/glyph-explosive-rune-damage-roll-ability-modifier.ts);
[Spiritual Weapon's attacks](packages/battle-runtime/src/battle-reducer/spell-attack-damage-roll-options.ts);
[start-of-turn damage](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts).

## A96: A turned creature moves as far as the table rules it can, then its turn ends

**Assumption:** On each of its turns, a creature turned by Turn Undead must
first move away from the Cleric along a route the table supplies. The route
may be shorter than its remaining movement when that is as far as it can get,
and the table may answer that it has nowhere to go. Its turn then
ends. Damage that ends the effect partway, such as an Opportunity Attack,
lets it finish the route and keep the rest of its turn. Its targets need no
sight: any Undead of the Cleric's choice within 30 feet qualifies. A turned
creature that also has a Command order for that turn follows the order where
its conditions allow: its Frightened condition keeps it from willingly moving
closer to the Cleric, who may not be Command's caster. So the table's route for
Command's Approach or Flee may be shorter than the order asks, or no route at
all; once an Approach that didn't end its turn is done, it moves away from the
Cleric with the movement it has left. Grovel, Drop and Halt are followed as
written. It moves away again on its next turn. An Undead with Immunity to
Frightened that fails its save still has Incapacitated and still moves away,
but it follows a Command order in full, since nothing it fears limits its route.
One with Immunity to both conditions (Swarm of Crawling Claws) still moves away
for the same duration: the movement instruction is independent of those
conditions. Immunity prevents each condition, not the failed save's movement.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 2: Channel
Divinity", Turn Undead: "Each Undead of your choice within 30 feet of you must
make a Wisdom saving throw. If the creature fails its save, it has the
Frightened and Incapacitated conditions for 1 minute. For that duration, it
tries to move as far from you as it can on its turns. This effect ends early
on the creature if it takes any damage". `.references/srd-5.2.1/rules-glossary.md`,
"Incapacitated": "You can't take any action, Bonus Action, or Reaction." The
rules don't say how "as far from you as it can" is measured, so the model
takes the table's route. Since an Incapacitated creature has nothing else to
do with its turn, the model ends it after the move. The rules don't say what
happens to a move in progress when the effect ends; the model completes the
declared route, as it does for other movement an Opportunity Attack
interrupts. The rules don't say which wins when a turned creature is also
under Command (`.references/srd-5.2.1/spells.md`, Command: the target must
"follow the command on its next turn", for example Flee: "The target spends
its turn moving away from you by the fastest available means"); the two can
pull toward different casters. The model lets Command's one-turn order win,
as it already handles Command's orders before any other turn behavior, but
Command doesn't lift the Frightened condition ("Can't Approach. You can't
willingly move closer to the source of fear"), and following an order is
willing movement. The rules don't say whether the movement needs the
conditions: "for that duration" can mean their duration or the minute alone.
The model needs at least one of them: a creature with neither could still act,
and the rules don't say how the forced move would fit with its other acts.

[Move-away resolution](packages/battle-runtime/src/battle-reducer/compelled-behavior-procedures.ts).

## A101: Holy Aura's chosen creatures are its reported members, and only other attackers have Disadvantage

**Assumption:** The creatures Holy Aura's caster chooses are the members the
table reports in its Emanation, and the table may report the caster itself.
The choice can change with each report, so a creature that enters the aura
can be chosen then. An attack roll against a reported member has Disadvantage
only when the attacker isn't itself reported in that same aura. A creature
the caster chose that attacks another chosen creature (for example while
Charmed) rolls normally.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Holy Aura": "While
in the aura, creatures of your choice have Advantage on all saving throws, and
other creatures have Disadvantage on attack rolls against them." The text
doesn't say when the caster chooses (at casting, or whenever a creature is in
the aura), whether the caster can choose itself, or whether "other creatures"
means every attacker or the creatures the caster didn't choose. The model
reads the choice as part of each membership report (A97), lets the caster
choose itself as it would any creature, and reads "other creatures" as the
creatures not chosen (owner ruling, 2026-12-18).

[Emanation members](packages/battle-runtime/src/battle-reducer/emanation-aura-membership.ts) ·
[Attack roll modes](packages/battle-runtime/src/battle-reducer/attack-roll-mode-collector.ts).

## A102: Holy Aura's Blinding save happens whatever the hit's damage does to the spell

**Assumption:** When a Fiend or an Undead hits a creature that benefits from
Holy Aura with a melee attack roll, the attacker makes its Constitution saving
throw even if the hit's damage ends the spell first (the caster drops to 0
Hit Points or fails its Concentration save). The save is one of the things at
the hit, ordered with the attack's damage by the creature whose turn it is
(A88), and the order doesn't change whether it happens. A Blinded condition
the attacker already has from the save lasts until the end of its next turn,
even if the spell then ends.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Holy Aura": "when
a Fiend or an Undead hits an affected creature with a melee attack roll, the
attacker must succeed on a Constitution saving throw or have the Blinded
condition until the end of its next turn." The hit is the trigger, and it
happens while the creature is affected. The rules don't say whether a save
that comes after the hit's damage still happens once that damage ended the
spell. Under A88 the attacker would order its damage first to skip the save,
so the model ties the save to the hit alone (owner ruling).

[Melee hit save](packages/battle-runtime/src/battle-reducer/emanation-aura-melee-hit-save.ts) ·
[Hit uses](packages/battle-runtime/src/battle-reducer/attack-hit-uses.ts).

## A104: A drain counts all the damage taken, and a character it kills keeps it

**Assumption:** An effect that reduces a creature's Hit Point maximum "by an
amount equal to the damage taken" (Harm's failed save) counts the damage the
creature takes after Resistance and Vulnerability, including what Temporary
Hit Points absorb (as in A72), and not capped at the Hit Points it had left.
A drain equal to the damage of one type taken (the Clay Golem's Slam: "equal to
the Acid damage taken") counts only that part of the hit's damage, by the same
rules; a reduction of the whole damage takes its share from each type (A43).
The damage applies first, so the Massive Damage and 0 Hit Points tests use the
maximum before the drain. Hit Points above the new maximum drop to it. A
drain's floor ("can't reduce ... below 1") is measured against the maximum
when the drain applies, a Hit Point maximum increase such as Aid's included;
if that increase later ends and the maximum reaches 0, the creature dies, and
its sheet keeps no more reduction than its own maximum. A
character whose maximum a drain takes to 0 dies, and its sheet keeps the
whole reduction: its maximum stays 0, so a revival that returns it "with 1
Hit Point" (Raise Dead) can't, until something removes the reduction.
Reincarnate forms a new body, which starts without the old body's drain, so
it clears the reduction.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Hit
Point Maximum of 0": "A creature dies if its Hit Point maximum reaches 0.
Certain effects drain life energy, reducing a creature's Hit Point maximum."
`spells.md`, "Harm": "its Hit Point maximum is reduced by an amount equal to
the Necrotic damage it took". The rules don't say whether damage Temporary
Hit Points absorb is "damage taken" for a drain, whether a drain's floor
counts a temporary increase (Aid: "Each target's Hit Point maximum and
current Hit Points increase by 5 for the duration"), nor what a revival does
for a creature whose maximum is 0. The sheet's reduction is the owner's ruling
(2026-12-18); a dead creature is an object, so Greater Restoration can't
reach it either. Reincarnate "forms a new body" for the soul; the owner ruled
(2026-12-18) that what affected the old body doesn't carry over, so the drain
goes and the new body's Hit Points stay with the table as before. Battle and
the sheet don't model Resurrection or True Resurrection, so this note settles
nothing for them; the owner's reading of True Resurrection is that it lifts
what affected the creature's old body, the drain included.

[Drain](packages/battle-runtime/src/battle-reducer/damage-apply.ts) ·
[Sheet maximum](packages/character-sheet-runtime/src/hit-points.ts) ·
[Reincarnate](packages/character-sheet-runtime/src/restoration-death-spells.ts).

## A103: A character makes Wild Resurgence's Spell Slot exchange only while it can act

**Assumption:** In battle, Wild Resurgence's exchange (a Spell Slot for one
use of Wild Shape) is offered on the character's own turn while it can act,
as a change of weapon grip is (A65): not while it has the Incapacitated
condition, which Unconscious includes. It is still offered while Command's Halt
applies, since it is neither a move nor an action.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Level 5: Wild
Resurgence": "Once on each of your turns, if you have no uses of Wild Shape
left, you can give yourself one use by expending a spell slot (no action
required)." `.references/srd-5.2.1/rules-glossary.md`, "Incapacitated
[Condition]": "You can't take any action, Bonus Action, or Reaction." The
exchange is none of those, so the condition doesn't name it, and the rules
don't say whether a creature that can't act can still make a choice that
needs no action. The model reads the exchange as a choice the character makes
while active on its turn, the same reading as A65's change of grip.

[Exchange](packages/battle-runtime/src/battle-reducer/spell-slot-feature-use-exchange.ts).

## A105: Nick acts on the extra attack's own weapon, and the turn has one Light extra attack

**Assumption:** Nick applies when the weapon that makes the Light property's
extra attack (the off-hand weapon) has Nick as its mastery and the character
can use it. That extra attack is then part of the Attack action already taken:
it costs no Bonus Action and stays available for the rest of the turn, like
the Attack action's remaining attacks. The turn has one Light extra attack,
whichever route makes it: after it, neither the Nick route nor the Bonus Action
route is offered, even after another Light attack. The extra attack keeps the
Light property's damage rule (no positive ability modifier without
Two-Weapon Fighting). Battle offers only the Nick route when Nick applies,
since the Bonus Action route would only spend the Bonus Action.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Nick": "When you
make the extra attack of the Light property, you can make it as part of the
Attack action instead of as a Bonus Action. You can make this extra attack
only once per turn." "Light": "you can make one extra attack as a Bonus Action
later on the same turn with a different Light weapon". "Mastery Properties":
"Each Mastery property requires a feature like Weapon Mastery to use it." The
text doesn't say which of the two Light weapons must have Nick; a mastery
property is used by attacking with its weapon, so the model reads it as the
weapon making the extra attack. "Only once per turn" with the Light
property's "one extra attack" reads as one Light extra attack per turn by
either route.

[Off-hand attacks](packages/battle-runtime/src/battle-reducer/attack-offhand.ts) ·
[Nick lookup](packages/battle-runtime/src/battle-reducer/attack-damage-apply.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/weapon-mastery-nick-core.qnt).

## A106: Sight is one decision; the table gives the geometry it turns on

**Assumption:** Whether a creature sees another is one shared decision. The
battle owns the observer's conditions (Blinded, Unconscious), senses (a Stat
Block's or form's, those of features and traits, and the Tremorsense of a
running Stonecunning) and effects (See Invisibility), and the target's Invisible
condition, hiding and plane (and what takes their benefit away, such as Faerie
Fire). The table gives geometry only, never "sees": distance, cover, whether a
sight line runs to the target, the light at the target and the worst obscurement
on the line. Table facts never override what the battle owns, and a fact the
table hasn't given is unknown, not false.

Each means of sight answers for itself, and the decision names every means that
succeeds:

- **Vision** needs working eyes, an open line, light at the target and a target
  that isn't concealed (Invisible, hidden or on the Ethereal Plane) unless See
  Invisibility shows it. Darkvision within range sees through nonmagical
  Darkness; a Stat Block's Darkvision "unimpeded by magical Darkness" and
  Devil's Sight see through both kinds.
- **Truesight** needs working eyes and an open line. Within range it sees through
  both kinds of Darkness, sees Invisible and hidden creatures for that observer
  only, and sees into the Ethereal Plane.
- **Blindsight** sees within range short of Total Cover, Blinded or not, but not
  into the Ethereal Plane.
- **Tremorsense** places a creature touching the same surface but never counts as
  seeing it. One that needs stone (Stonecunning) works only while the table says
  that the observer is on or touching stone. That is a fact of its own: a Dwarf on
  a wooden floor with a hand on a stone wall shares the floor with a creature and
  touches stone. No question of a battle turns on where Tremorsense places a
  creature, so none asks for that fact: the table judges it, and an SDK host can
  give it to `combatantSightOfTarget`.

An Unconscious observer is unaware, so none of these tells it anything. With no
spatial facts ordinary vision assumes an open line in good light, as before;
where only a special sense could decide, the answer is that the facts are
missing, never a sighting.

Line of sight is a separate answer: an open line with no Darkness the observer's
senses can't see through. Fog and foliage are opaque to all of them. Blinded and
an Invisible target don't break it. Blindsight doesn't rely on it and can see
without it. With no spatial facts it is unknown.

Where the rules are silent, these readings apply:

- Fog, foliage or magical Darkness anywhere on the line hides the target,
  including around the observer. Nonmagical Darkness counts only at the target,
  so a lit creature is seen across a dark room.
- Total Cover behind a transparent barrier leaves the sight line open; the table
  reports no sight line when anything opaque is in the way.
- The table counts light that tracked effects shed (Faerie Fire, Daylight) in
  the light at the target.
- Blinded's attack-roll effects apply even when Blindsight perceives the other
  creature, since the condition has no exception.
- A rule that asks whether a creature "has" a sense (Mirror Image) asks about the
  sense alone, not its range.
- Frightened "within line of sight" means the line of sight above; a table may
  read it as "sees".
- A hidden creature that steps into open view stays hidden until an event the
  rules list ends it, or the table ends it.

The observer's senses are its Stat Block's or Wild Shape form's, plus those of
its class features, Eldritch Invocations (Devil's Sight) and species traits,
including the lineage it chose (a Drow's Darkvision). In Wild Shape its species
traits' senses, the lineage's among them, are set aside. Where two sources give
the same sense, the longer range counts. No effect puts a combatant on the
Ethereal Plane yet. Attack rolls keep their own contributions: Truesight within
range takes away an Invisible creature's attack benefit against that observer, as
See Invisibility and Blindsight already did. Blur's Disadvantage goes when the
attacker perceives the caster with Blindsight or Truesight within range; where
the table says the attacker can't see the target, the line is closed to
Truesight. These rules read the attacker's own senses on every attack, Reactions
and follow-up attacks (Cleave, Horde Breaker) included.

Faerie Fire's Advantage and the Disadvantage for a target the attacker can't see
ask whether the attacker sees the target. The attack's facts already give the
distance and cover; the line, light and obscurement are optional facts beside
them, and without them the line is open and in good light. The table can still
say outright that the attacker can't see the target, which closes the line. For
an object the table says whether the attacker can see it, and a yes gives no
sight to a Blinded attacker without Blindsight in range. Where the object's
facts give no exact distance, the yes covers that range too.

An Opportunity Attack opens only when its reactor sees the mover by any of these
means. The threat already gives the distance and cover, which settle Blindsight;
the line, light and obscurement are optional facts on the threat. Without them a
Truesight that the answer rests on is unknown, and the movement is refused until
the table gives them.

A Reaction that needs a visible creature (Cutting Words, Uncanny Dodge) is
offered to a responder that could see it from some place, and the choice names
that creature. The table's facts come with the choice: optional while eyesight
could show it, required where only a special sense could. Facts that show the
responder can't see the creature, or that it is beyond Cutting Words' 60 feet,
refuse the choice, and the responder can still decline. The Bard answering their
own check is at their own place, with nothing between.

A feature that chooses a creature its user can see (Deflect Attacks' redirect,
Abjure Foes, Divine Spark, Superior Hunter's Prey) works the same way: it offers
every creature the user could see from some place, the request names the ones
that need the table's facts, and the facts come with the chosen creature. Facts
that put the creature out of the user's sight or beyond the feature's own range
from the user refuse it, as does Total Cover for a redirected ranged attack, for
Abjure Foes and for Divine Spark. A user that sees itself is at its own place
and takes no facts. Bardic Inspiration asks the same question the other way
round, whether its target sees the Bard, and a target that hears the Bard within
60 feet doesn't need to.

Whether a caster sees a point it picks (Call Lightning's cloud and bolts, or
Black Tentacles' ground) uses the same decision. The point is never Invisible or
hidden, and the table supplies its spatial facts because it has no state of its
own. A point outside the caster's sight is refused. Black Tentacles asks for
"ground that you can see within range"; the Glyph exception is recorded in A142.

A Frightened creature has Disadvantage on its attack rolls and ability checks
while a source of its fear is within its line of sight. The source is the
creature whose spell, feature or other effect frightens it. Before each attack
roll or supported ability check, the table answers one exact-roll source-sight
question, naming every current in-battle source once. Accepted spatial facts are
retained for that roller, roll question and occurrence; replay may reorder
identical source facts but cannot replace them. Target placement alone does not
answer that question. One source within line of sight gives Disadvantage. Missing
source observations remain unknown. Spellcasting ability checks use the same
qualification; sources outside battle and table-owned Initiative stay with the
table. Fear's separate end-turn line-of-sight save remains its own rule.

A Frightened creature's own movement can't bring it closer to a source of its
fear, in sight or not. The table says for each source whether any part of the
route comes closer, and a route that does is refused. This covers movement by its
Speed, a Reaction or a feature, and Jump. It doesn't cover being pushed, dragged
or carried, or teleporting, which the table still rules on. Fleeing from a source
already keeps away from it, so that route needs no other fact: Dissonant Whispers
from its caster, and Command and Turn Undead (A96).

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Blindsight", "Truesight", "Darkvision", "Tremorsense" ("it
doesn't count as a form of sight"), "Blinded",
"Invisible", "Unconscious" and "Heavily Obscured". `classes.md`, "Devil's
Sight". `character-origins.md`, "Elven Lineage": "The range of your Darkvision
increases to 120 feet". `playing-the-game.md`, "Vision and Light": a Heavily Obscured area "is
opaque"; "Opportunity Attacks": "a creature that you can see". `classes.md`, "Cutting
Words": "a creature that you can see within 60 feet of yourself"; "Uncanny
Dodge": "an attacker that you can see"; "Deflect Attacks": "a creature you can
see within 60 feet of yourself that isn't behind Total Cover"; "Abjure Foes":
"that you can see within 60 feet of yourself"; "Divine Spark": "another creature
you can see within 30 feet of yourself"; "Superior Hunter's Prey": "a
different creature that you can see"; "Bardic Inspiration": "who can see or hear
you". `spells.md`,
"Conjure Woodland Beings": "a creature you can see";
"Blur": "perceives you with Blindsight or Truesight"; "Mirror Image": "has the
Blinded condition, Blindsight, or Truesight"; "Faerie Fire": "if the attacker
can see it". `playing-the-game.md`, "Unseen Attackers and Targets". The runtime owns no
positions, so range, cover and light come from the table; the rules don't say
how a table measures them. Hide grants the Invisible condition, and Truesight
can see Invisible creatures; the condition has no exception for the source that
granted it. Hide lists Total Cover and "out of any enemy's line of sight" as
separate requirements, so cover alone doesn't close the line. "Frightened": "You have
Disadvantage on ability checks and attack rolls while the source of fear is
within line of sight" and "You can't willingly move closer to the source of
fear"; it doesn't say how closer is measured, or whether moving under a spell's
order is willing. Visibility does
not replace the independent range, path, cover or area-membership checks.

[Decision](packages/battle-runtime/src/battle-reducer/observer-sight.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/observer-sight.qnt) ·
[Conjure Woodland Beings](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Points a caster picks](packages/battle-runtime/src/battle-reducer/caster-sight.ts) ·
[Attack rolls](packages/battle-runtime/src/battle-reducer/attack-roll-mode-collector.ts).

## A107: Castings of one damage-area spell that hold a creature at once act as one

**Assumption:** When the areas of two or more castings of the same spell hold
a creature at the moment one of them would make it save (Conjure Woodland
Beings, Spirit Guardians, Cloudkill, Insect Plague, Black Tentacles, Guardian of
Faith, Conjure Animals, Wind Wall), or would damage it without one (Wall of
Fire), only one casting applies: the most potent, which for a damage area is the
one with more damage (more or bigger dice), or the most recent of equally potent
castings. Recency is the round and turn order of the turns they were cast on;
two castings of one turn aren't ordered, so neither outranks the other. Castings
that hold the creature at once share one save per turn, so a creature that saved
against one of them this turn and is still in its area doesn't save against
another. A casting whose area doesn't hold the creature at that moment doesn't
matter, so moving out of one area and into another on the same turn gives a save
from each.
Damage that comes without a save is shared in the same way for each trigger: a
creature that one Wall of Fire burned on entry this turn and still holds isn't
burned for entering another, but the end of its turn still burns it, once.
An area holds the creatures inside it, also when it would do nothing more to
them. When a creature's turn ends, a Wall of Fire also holds that creature if it
is within 10 feet of the wall's burning side.
The runtime owns no positions: the table says, for every other casting of the
spell that could affect the creature, whether its area holds it, and a casting
it doesn't speak to is never assumed empty. Membership is distinct from
applicability: a rival only displaces the requested casting if it can affect
that creature. If sight is required, each caster uses its own conditions,
senses and spatial facts; missing facts are requested when they can change
which casting applies. A previous save still counts while its area holds the
creature, even if that caster later loses sight of it.
A moving Cloudkill skips a creature
that another casting outranks it for, with no save, and the turn goes on; the
question is asked when that creature's save comes up, so a casting that ended
earlier in the same movement no longer counts, and what the table said about it
is set aside. A save the table asks for directly is refused instead. Different
spells still each apply.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects": "the effects of the same spell cast multiple times don't combine.
Instead, the most potent effect ... applies while their durations overlap. The
most recent effect applies if the castings are equally potent". The rules
don't say how potency compares for damage areas whose save DCs or damage
types differ (Spirit Guardians' Radiant or Necrotic), or whether "once per
turn" counts per casting; damage dice and the shared turn limit are this
reading.

[Selection](packages/battle-runtime/src/battle-reducer/same-spell-area-overlap.ts) ·
[Save trigger](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Combining rule](packages/battle-runtime/src/battle-reducer/combining-spell-effects.ts).

## A111: A magic weapon's bonus and its magic ammunition's bonus add together

**Assumption:** A shot adds the bonus of the weapon that fires it (its own +1,
+2 or +3, or Magic Weapon's) and the bonus of the piece of ammunition fired: a
+2 Longbow firing a +1 arrow adds 3 to the attack roll and 3 to the damage
roll. The piece is expended by the attack, hit or miss, so a battle never
fires it twice. Which spent pieces a creature gets back after the fight, and
that one that hit is no longer magical, stay with the table.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Weapon, +1,
+2, or +3": "You have a bonus to attack rolls and damage rolls made with this
magic weapon." "Ammunition, +1, +2, or +3": "You have a bonus to attack rolls
and damage rolls made with this piece of magic ammunition ... Once it hits a
target, the ammunition is no longer magical." A shot is made with both, and
they are different items, so each bonus applies by its own words; the rules
don't say whether they add up or the higher one counts. `equipment.md`,
"Ammunition": "Each attack expends one piece of ammunition."

[Attack options](packages/battle-runtime/src/battle-reducer/attack-damage-apply.ts) ·
[Ammunition](packages/battle-runtime/src/battle-ammunition.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/weapon-bonus-template-core.qnt).

## A108: Maximized healing changes only the dice rolled for the healing

**Assumption:** While Beacon of Hope is on a creature, each die rolled to heal
it counts as its highest number, whatever was rolled, and any modifier is added
as usual. Healing that rolls no dice of its own is unchanged: half of the
Necrotic damage Vampiric Touch dealt, a share of Preserve Life's Hit Points, the
flat Hit Points of Disciple of Life or Blessed Healer, the 1 Hit Point of a
natural 20 on a Death Saving Throw. When one roll heals several creatures, each
reads it for itself, so the roll is still made even if every creature it heals
is a target of the spell.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Beacon of Hope":
"regains the maximum number of Hit Points possible from any healing". The rules
don't say whether "possible" reaches back past the healing to a roll it depends
on, such as Vampiric Touch's damage. This reading stops at the healing: that
damage has already been dealt, and half of it is the only amount possible.

[Healing dice](packages/battle-runtime/src/battle-reducer/healing-dice.ts) ·
[Spell](packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/saving-throw-advantage-and-maximized-healing.ts).

## A112: Fire Shield's damage comes once the attack is over, whatever the hit did

**Assumption:** When a creature within 5 feet hits the caster of Fire Shield
with a melee attack roll, the attacker takes the shield's damage once the
attack, and whatever interrupted it, is over: after the attack's damage and
the other things at the hit, and for an Opportunity Attack after the movement
it interrupted. The damage is dealt even if the hit drops the caster to 0 Hit
Points or ends the spell, but not to an attacker that has died by then. An
attack that hits several times, or a Cleave attack's second hit, causes it
once per attack roll, in the order of the hits.

For a melee spell attack the attacker is the spell's caster, so a hit from
Spiritual Weapon burns its caster only if the caster is within 5 feet of the
creature hit, wherever the weapon is. When the hit doesn't say how far the
attacker is (a melee attack whose reach is 5 feet or less is close enough),
the table is asked.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Fire Shield":
"whenever a creature within 5 feet of you hits you with a melee attack roll,
the shield erupts with flame. The attacker takes 2d8 Fire damage from a warm
shield or 2d8 Cold damage from a chill shield." The hit is the trigger, and it
happens while the shield is up, so what the hit's damage does afterwards
doesn't undo it (as with Holy Aura's save, A102). The rules don't say when in
the attack the attacker takes the damage. The runtime deals it as its own step
after the attack, so the damage's own consequences (a Concentration save, 0
Hit Points, a Reaction to it) don't open inside the attack that caused it.
They also don't say who the attacker is when a spell attacks from elsewhere;
"Spiritual Weapon" says "you can immediately make one melee spell attack
against one creature within 5 feet of the force", so its caster makes the
attack.

[Melee hits](packages/battle-runtime/src/battle-reducer/melee-hit-on-creature.ts) ·
[Damage dealt back](packages/battle-runtime/src/battle-reducer/melee-hit-retaliatory-damage.ts).

## A113: A Stat Block attack whose bonus fits several abilities uses Strength in melee and Dexterity at range

**Assumption:** A Stat Block attack roll's ability is the one whose modifier
plus the creature's Proficiency Bonus equals the printed bonus. When two or
more abilities fit (the Harpy's Claw fits Strength, Dexterity and Charisma), a
melee attack uses Strength, or Dexterity if Strength doesn't fit, and a ranged
attack uses Dexterity. A ranged attack that Dexterity doesn't fit uses the one
other ability besides Strength that fits, which for every such SRD attack
(Djinni's Storm Bolt, Drider's Poison Burst, Mummy Lord's Channel Negative
Energy, the Priest's and Priest Acolyte's Radiant Flame) is the creature's
spellcasting ability.
A "Melee or Ranged Attack Roll" is one attack with one ability, the melee rule's:
the Guard's Spear uses Strength in melee and thrown, though Dexterity fits too.
Where this picks none (no Strength or Dexterity in melee, or two such
abilities at range), any ability that fits may be authored.
Constitution counts only when no other ability fits: the Iron Golem's Fiery
Bolt, the Stone Golem's Force Bolt and the Violet Fungus's Rotting Touch use it.

**Rules basis / gap:** `.references/srd-5.2.1/monsters.md`, "Attack
Notation," gives only the attack's bonus, not its ability.
`.references/srd-5.2.1/playing-the-game.md`, "Attack Roll Abilities," is the
default mapping when nothing names the ability: Strength for a melee attack
with a weapon or an Unarmed Strike, Dexterity for a ranged weapon attack, and
the spellcasting ability for a spell attack. "Some features let you use
different ability modifiers," such as Finesse (Strength or Dexterity), so the
printed bonus overrides the default only when the default doesn't fit it: a
melee attack Strength doesn't fit is taken as Finesse-like, and a ranged
attack Dexterity doesn't fit as magic. No default names Constitution, so it is
the last choice; the Stone Golem's Slow has it as its spellcasting ability.
`.references/srd-5.2.1/equipment.md`, "Thrown," has a thrown Melee weapon "use the
same ability modifier for the attack and damage rolls that you use for a melee
attack with that weapon." The ability matters only to rules that name it, such as
Ray of Enfeeblement's Disadvantage on Strength-based D20 Tests.

[Ruling](packages/surface/src/surface/stat-block-raw-projection.ts).

## A126: A revival's minute is ten rounds from the turn the creature died on

**Assumption:** A creature "has died within the last minute" (Revivify) from
the turn it died on until the turn of the same Initiative place ten rounds
later, that turn included; after it, the minute is over. A creature's death is
dated to the turn being taken when it dies, so a creature that dies of its own
failed Death Saving Throw died on its own turn. If the creature whose turn it
was leaves the battle, its place in the Initiative order still counts. A
creature that was already dead when it entered the battle can't be revived in
it, since the battle doesn't know when it died.

The table answers for the spirit when the caster touches the creature. A
spirit that refuses leaves the creature dead, and the casting is spent all the
same: the spell slot, the action and the material. The creature returns with
its effects, its Unconscious from 0 Hit Points over and its Death Saving Throws
reset, and keeps its other conditions, Prone among them. Its Hit Points are set
rather than regained, so an effect that stops it regaining Hit Points doesn't
stop the revival. A creature whose Hit Point maximum is 0 can't be revived
(A104). Whether it died of old age, what body parts it is missing and the
diamond the spell consumes are the table's. Death ends the character's item
Attunements in Battle: their benefits stop, including calculations lent by an
ability-setting item. Revival keeps them ended, and settlement carries that
loss back to the Character Sheet. This transition uses the character's admitted
item facts; it is not a general rebuild for changing equipment during battle.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Revivify": "You
touch a creature that has died within the last minute. That creature revives
with 1 Hit Point. This spell can't revive a creature that has died of old age,
nor does it restore any missing body parts." `rules-glossary.md`, "Dead": "the
spirit knows who is casting it and can refuse", "the revival effect determines
the creature's current Hit Points", and the creature returns "with any
conditions, magical contagions, or curses that were affecting it at death if
the durations of those effects are still ongoing". `playing-the-game.md`,
"The Order of Combat": "A round represents about 6 seconds in the game
world". The rules don't say on which
turn of the tenth round a minute is over, or when in the casting the spirit
refuses.

[Death time](packages/battle-runtime/src/battle-reducer/creature-death.ts) ·
[Casting](packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/revive-dead-creature.ts) ·
[Return to life](packages/battle-runtime/src/battle-reducer/damage-apply.ts).

## A127: Freedom of Movement stops what spells do to Speed, not what they do otherwise

**Assumption:** What Freedom of Movement stops, and how its escape is paid:

- "Unaffected by Difficult Terrain" is about the extra movement: each foot in
  Difficult Terrain costs what it does elsewhere, whatever made the terrain
  difficult. An area's other effects still apply, so Spike Growth still deals
  its damage. Crawling still costs its extra foot.
- "Magical" follows the glossary: a spell's effect is; a class feature, a
  Weapon Mastery property, armor, Exhaustion, a grapple or a Stat Block action
  isn't unless its text says so. So a creature under the spell is still slowed
  by Weapon Mastery's Slow, Hamstring Blow, Stunning Strike and heavy armor.
- A spell "reduces" Speed when it takes feet off it, halves it or sets it to 0
  (Ray of Frost, Slow, the end of Haste, Hypnotic Pattern, Spirit Guardians).
  Its other effects stay: Slow's Armor Class and action limits, Hypnotic
  Pattern's Incapacitated. A Speed of 0 that comes with a condition the spell
  doesn't name (Unconscious from Sleep, Petrified) also stays, since that
  condition isn't stopped. A stopped reduction takes no part in combining
  castings of one spell, and increases still apply.
- "Nor cause the target to have" the Paralyzed or Restrained condition covers
  one a spell already gave: it is stopped while Freedom of Movement lasts, and
  comes back if that spell outlasts it, as with Immunity to a condition. A
  condition the table sets without a source isn't taken to be magical.
- The 5 feet that end a grapple come from the movement the target would have
  without the grapple, because Grappled makes its Speed 0 and the escape could
  otherwise never be paid. It needs the 5 feet left, so it can't escape on a
  turn it has used up its Speed, or while something else also holds its Speed
  at 0. It takes no action. A creature is in one grapple at a time (A128), so
  it never has a second one to pay for. The spell doesn't stop a creature from
  grappling the target.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Freedom of
Movement": "the target's movement is unaffected by Difficult Terrain, and
spells and other magical effects can neither reduce the target's Speed nor
cause the target to have the Paralyzed or Restrained conditions ... the target
can spend 5 feet of movement to automatically escape from nonmagical
restraints, such as manacles or a creature imposing the Grappled condition on
it." `rules-glossary.md`, "Magical Effect": "An effect is magical if it is
created by a spell, a magic item, or a phenomenon that a rule labels as
magical"; "Grappled": "Your Speed is 0 and can't increase." The rules don't
say whether a condition from before the cast ends, or where a creature with
Speed 0 finds the 5 feet.

[Conditions](packages/battle-runtime/src/active-effect/condition-ledger.ts) ·
[Speed](packages/battle-runtime/src/battle-reducer/speed-collector.ts) ·
[Movement costs](packages/battle-runtime/src/battle-reducer/movement-path.ts) ·
[Escape](packages/battle-runtime/src/battle-reducer/grapple-movement-escape.ts).

## A114: Phantasmal Killer's "Psychic damage again" is a new full roll of the casting's dice

**Assumption:** When a target of Phantasmal Killer fails the save at the end of
its turn, it takes the casting's damage from a new roll: 4d10 plus 1d10 for
each slot level above 4, not halved and not the number rolled at the cast. The
save the spell asks for as it is cast halves the damage on a success; a
success at the end of a turn deals nothing and ends the spell. The damage is
dealt after that save fails, so it comes at the end of the turn with the
creature's other end-of-turn effects, and a creature that orders those (a Monk
with Self-Restoration) orders the save and its damage as one effect. The
Disadvantage covers attack rolls and ability checks of every ability, not
saving throws.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Phantasmal Killer":
"On a failed save, the target takes 4d10 Psychic damage and has Disadvantage
on ability checks and attack rolls for the duration ... the target makes a
Wisdom saving throw at the end of each of its turns. On a failed save, it
takes the Psychic damage again. On a successful save, the spell ends." The
rules don't say whether "the Psychic damage" is the dice or the number they
came to.

Overlapping castings on one creature use the damage potency of A107: twice
average damage, then the most recent of equally potent castings. Only that
casting asks for its end-turn save and deals recurring damage. Suppressed
castings stay stored and resume when the dominant casting ends; a successful
save against the dominant casting does not trigger another casting's save or
damage in that same end-turn occurrence. This choice was accepted by the
operator for integration.

[Effect and end-of-turn save](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts) ·
[Admission](packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/_save-gate-helpers.ts).

## A116: Fear's flight comes first in the turn, takes the Dash only with somewhere to go, and leaves the rest of the turn

**Assumption:** A creature Frightened by Fear flees at the start of each of its
turns: it takes the Dash action and moves away from the caster along the safest
route the table supplies, before anything else but standing up from Prone. The
route may be shorter than its movement with the Dash. When the table rules that
it has nowhere to move, or it can't move, it doesn't take the Dash action. A
creature that can't take the Dash action flees with the movement it has. After
the flight the turn goes on: it may still use a Bonus Action, or the movement
the route left. It flees once a turn, however many castings of Fear it is
under. An order of Command for that turn comes first (A96).

Every creature that fails the save against the cast drops whatever it is
holding, including one that can't have the Frightened condition; such a
creature doesn't flee, since only "a Frightened creature" does. The save at the
end of its turns is made only when the table says that it has no line of sight
to the caster.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Fear": "Each
creature in a 30-foot Cone must succeed on a Wisdom saving throw or drop
whatever it is holding and have the Frightened condition for the duration. A
Frightened creature takes the Dash action and moves away from you by the safest
route on each of its turns unless there is nowhere to move. If the creature
ends its turn in a space where it doesn't have line of sight to you, the
creature makes a Wisdom saving throw. On a successful save, the spell ends on
that creature." The rules don't say when in the turn it flees, how far, what
else it may do that turn, or whether "unless there is nowhere to move" spares
it the Dash action. Fleeing first keeps the creature from acting beside the
caster before it runs, and standing up is part of getting away.

[Flight](packages/battle-runtime/src/battle-reducer/dash-away-condition.ts) ·
[Movement](packages/battle-runtime/src/battle-reducer/compelled-behavior-procedures.ts) ·
[Drop](packages/battle-runtime/src/battle-reducer/spell-forced-drop.ts) ·
[End-of-turn save](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts).

## A119: A creature in Banishment's demiplane is out of reach but keeps its turns, and one sent to another plane has no more turns

**Assumption:** While Banishment holds a creature in the demiplane, nothing on
the battlefield can target or affect it, and it can't act, react or move there.
Its place in the Initiative order stays and its turns still come, so whatever
lasts until the start or end of one of them runs out on time, and it still makes
its own saves then. On its turn it can only end the turn, its Concentration, or
a feature it has switched on. Its grapples end when it leaves, on both sides. It
is in no aura, and an aura or a light it carries goes with it.

A creature that can't have the Incapacitated condition is transported all the
same, and still can't act on the battlefield.

When the spell ends, the creature is back, and the table places it. An
Aberration, a Celestial, an Elemental, a Fey, or a Fiend stays away when the
spell lasted its full minute: it is still listed in the battle, on another
plane, and its turns pass until the table removes it.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Banishment": the
target is "transported to a harmless demiplane for the duration. While there,
the target has the Incapacitated condition. When the spell ends, the target
reappears in the space it left or in the nearest unoccupied space if that space
is occupied." And: "If the target is an Aberration, a Celestial, an Elemental, a
Fey, or a Fiend, the target doesn't return if the spell lasts for 1 minute." The
rules don't say what becomes of its turns, its grapples, or the auras and
lights around it. A creature on another plane isn't within any range or area,
and time passes for it as for everyone else.

[Away from the battlefield](packages/battle-runtime/src/battle-reducer/away-from-battlefield.ts) ·
[Transport](packages/battle-runtime/src/battle-reducer/spells-active-effects.ts) ·
[Turn order](packages/battle-runtime/src/battle-reducer/turn-order-advance.ts).

## A121: Which of Bestow Curse's curses applies, and what its forced Dodge costs

**Assumption:** A creature cursed by two castings of Bestow Curse keeps both,
and only the most recent one applies, even if they are different curses or come
from different casters. The earlier one applies again if the later one ends
first. A creature that fails the save at the start of its turn takes the Dodge
action at once: that spends its action, and it keeps its movement, its Bonus
Action and any extra action. A creature that couldn't take the action, because
it is Incapacitated for example, isn't asked for the save.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects": "the effects of the same spell cast multiple times don't combine",
and "The most recent effect applies if the castings are equally potent". The
rules don't rank one curse above another, so this reading treats them all as
equally potent, whatever the slot. "Bestow Curse": "forced to take the Dodge
action on that turn" doesn't say when in the turn, and taking it at the start
leaves nothing else the action could be spent on first.

[Curses](packages/battle-runtime/src/battle-reducer/spell-curse.ts) ·
[Spell](packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/save-gated-curse.ts) ·
[Turn-start save](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts).

## A109: A monster's thrown weapons are counted from its Gear

**Assumption:** A "Melee or Ranged Attack Roll" is one attack the monster makes
either in melee or at range, chosen for each attack. When it is made with a
weapon from the Stat Block's Gear entry (the Ogre's three Javelins), each
accepted ranged attack, hit or miss, uses up one of them, and once none is left
the attack isn't available in melee either. An entry without a number is one
weapon. A weapon the Stat Block says returns after a ranged attack (the
Salamander's Flame Spear, the Solar's Flying Sword), and an attack with no
weapon (the Mage's Arcane Burst), never runs out. Picking a thrown weapon up
again during the battle isn't modelled.

**Rules basis / gap:** `.references/srd-5.2.1/monsters.md:169–175`, "Gear,"
describes the monster's equipment, and
`.references/srd-5.2.1/equipment.md:84`, "Thrown," has you throw the weapon
itself. The rules don't say outright that a monster's Gear limits its attacks.

**Counterfactual check against an explicit exception:**
`.references/srd-5.2.1/magic-items.md:1896`, "Dwarven Thrower," says:
"Immediately after hitting or missing, the weapon flies back to your hand."
If ordinary thrown weapons already returned automatically, this clause would
not change that behavior. Its explicit return after either outcome, together
with Thrown's instruction to throw the weapon itself, supports treating an
ordinary thrown weapon as no longer available in the thrower's hand after a
hit or miss. The Salamander's and Solar's explicit return clauses support the
same distinction. This is corroborating reasoning from a specific exception,
not a formal proof: a redundant clause can also be explanatory. It does not
establish destruction of the weapon, prohibit retrieving it, or specify a
recovery procedure. Counting the available Gear and leaving in-battle pickup
unmodelled are the separate model choices stated above.

[Counting](packages/battle-runtime/src/stat-block-execution-state.ts) ·
[Thrown Gear](packages/battle-runtime/src/procedure-admission/stat-block-procedure-execution-decision.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-melee-or-ranged-attack.qnt).

## A132: A Chromatic Orb that hits a Mirror Image duplicate doesn't leap

**Status: to-revise — provisional ruling.**

The operator prefers rolling the damage dice to determine a possible leap,
even though the duplicate takes no damage. Until that reading is implemented
and reviewed, the simpler behavior below is temporarily accepted for this rare
case. It must not be presented as settled RAW. The provisional integration
ruling and the preferred alternative are communicated in the PR discussion;
follow-up #1082 tracks the revision.

**Assumption:** When a duplicate takes the hit of a Chromatic Orb attack, no
damage is rolled, so the orb can't leap and the spell ends there, as it does on
a miss.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Mirror Image," says
"one of the duplicates is hit instead of you, and the duplicate is destroyed.
The duplicates otherwise ignore all other damage and effects." "Chromatic Orb"
has the target take 3d8 damage on a hit, and leap "if you roll the same number
on two or more of the d8s." The rules don't say whether the caster still rolls
damage against a duplicate that ignores it, to see whether the orb leaps. The
model asks for no damage roll against a duplicate, as for every other attack.

[Chromatic Orb](packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts) ·
[Mirror Image](packages/battle-runtime/src/battle-reducer/duplicate-hit-interception.ts).

## A130: When Bestow Curse adds its 1d8 Necrotic damage, and what changes it

**Assumption:** The curse's d8 is part of the damage that sets it off, so the
target makes one Concentration save for the total, and a creature at 0 Hit
Points fails one Death Saving Throw for it.

- It is rolled once for each damage roll that damages the target. Magic
  Missile's darts at one target share a roll and add one d8. Ice Knife's attack
  and its burst are two rolls, and so are Acid Arrow's hit and its later
  damage: each adds a d8.
- It applies only if the rest of the damage is more than 0 after the target's
  Immunity and Resistance. A spell attack that misses but still deals damage
  adds it. A weapon attack that misses doesn't, even with Graze.
- A Critical Hit doubles it. A successful save doesn't halve it.
- A spell's caster deals its damage, whoever delivers it: a creature that
  exhales with Dragon's Breath adds the d8 only for the curses of the caster of
  Dragon's Breath.
- Chromatic Orb leaps on a match among its own d8s, not the curse's.
- A curse that ended before the damage applies adds nothing.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Bestow Curse": "If
you deal damage to the target with an attack roll or a spell, the target takes
an extra 1d8 Necrotic damage." "Extra" damage reads like the extra damage of
other spells, which joins the damage of the hit, and
`.references/srd-5.2.1/playing-the-game.md`, "Critical Hits" rolls all of the
attack's damage dice twice. Nothing in the curse mentions a save, so the save
against another spell halves only that spell's own damage. The rules don't say
how often one spell can set the curse off, or whether a miss that deals damage
counts as damage "with an attack roll"; a spell attack's miss is still damage
with a spell. `.references/srd-5.2.1/equipment.md`, "Graze" says its damage "can
be increased only by increasing the ability modifier".

[Extra damage](packages/battle-runtime/src/battle-reducer/spell-curse-damage.ts) ·
[Later damage](packages/battle-runtime/src/battle-reducer/later-spell-damage.ts) ·
[Curses](packages/battle-runtime/src/battle-reducer/spell-curse.ts).

## A125: One magic item on two kinds of base item counts as two copies of it

**Assumption:** A character attuned to a magic item can't also be attuned to
the same item on another base item: a Defender Longsword and a Defender
Greatsword are two copies of Defender. The variants of one magic item that the
rules list separately (Weapon, +1 and Weapon, +2) are different items here,
though none of those requires Attunement. When a character holds two copies
and is attuned to one, the attuned copy is the one in the main hand, then the
one in the off hand, then a spare.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "No More Than
Three Items": "you can't attune to more than one copy of an item. For
example, you can't attune to more than one _Ring of Protection_ at a time."
The rules don't say whether a different base weapon makes a different item;
the magic item is one entry in `magic-items.md`, so its copies share its name.
Which of two equal copies is attuned has no rule: the character owns them as a
quantity, and the attuned one is the one in use.

[Attunement](packages/character-creation-runtime/src/character-build-attunement.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/attunement-core.qnt).

## A117: A magic item that sets an ability score lends it, and Hit Points follow

**Assumption:** An Amulet of Health, Gauntlets of Ogre Power or a Headband of
Intellect lends its wearer a score of 19 for as long as they wear it:

- What a level gain or a prerequisite asks for (multiclassing, a feat, the
  Constitution modifier recorded for each rolled level) reads the character's
  own score. Everything else reads the score the item sets.
- The Hit Point maximum changes with Constitution for every level the character
  has. Putting the amulet on raises the maximum and heals nothing. Taking it
  off lowers the maximum and brings current Hit Points down to it; a drain on
  the maximum stays, and a creature whose maximum reaches 0 that way dies.
- In a Wild Shape form, an item that the form wears sets the form's Strength or
  Constitution too. That reaches D20 Tests and the attacks made with worn
  weapons, but not the attack and damage bonuses printed in the form's Stat
  Block (A135). An item that merges with the form sets nothing, and the character
  keeps the Hit Point maximum they had.

The engine works out attack bonuses, spell save DCs, resource capacities and
the Hit Point maximum when a battle begins. So it doesn't let such an item fall
when its wearer assumes a form: it must merge or be worn. The spell save DC and
spell attack bonus also stay as they were while a Headband of Intellect is
merged.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Amulet of
Health": "Your Constitution is 19 while you wear this amulet. It has no effect
on you if your Constitution is 19 or higher without it." `rules-glossary.md`,
"Hit Points": "You can't have more Hit Points than your Hit Point maximum".
`playing-the-game.md`, "Hit Point Maximum of 0": "A creature dies if its Hit
Point maximum reaches 0." `character-creation.md`, "Gaining a Level": "When
your Constitution modifier increases by 1, your Hit Point maximum increases by
1 for each level you have attained." The rules don't say what happens to current Hit
Points when a maximum rises, or whether a prerequisite counts a borrowed score.
`classes.md`, "Wild Shape": "Worn equipment functions as normal", and
equipment "that merges with the form has no effect while you're in that form",
but the character keeps their "Hit Points" and "Hit Point Dice"; the rules
don't say how a merged amulet and the retained Hit Points fit together.

[Worn items](packages/character-creation-runtime/src/character-build-worn-items.ts) ·
[Hit Points](packages/character-sheet-runtime/src/attunement.ts) ·
[Wild Shape equipment](packages/battle-runtime/src/battle-reducer/wild-shape-equipment.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/worn-item-core.qnt).

## A123: A potion's spell effect combines like a casting, and the table mixes potions

**Assumption:** A Potion of Heroism puts its drinker "under the effect of the
Bless spell". That effect counts as one more casting of Bless: a creature that
drank the potion and was also blessed adds one d4, not two, and the other
effect goes on when one ends. The potion's effect has no caster and no
Concentration, and lasts as long as the potion says.

A Potion of Speed counts as one more casting of Haste in the same way: with
both, Speed doubles once, Armor Class rises by 2, and the creature gets one
additional action a turn. If the spell ends first, its lethargy still comes. A
Potion of Growth or Diminution counts as one more casting of Enlarge/Reduce, so
it replaces a casting the creature is already under (A49), and ends the
Concentration that kept that one going. A later casting, or a later potion,
applies in place of the potion while both last; the potion goes on after it.

The engine doesn't mix potions. A creature that drinks a second potion while
the first still works gets both effects as written; the table rolls on the
Potion Miscibility table and applies its result. The GM settles the damage type
of a Potion of Resistance when a character comes to own it, not when somebody
drinks it.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Combining Spell
Effects": "the effects of the same spell cast multiple times don't combine."
The rules don't say whether an item that gives a spell's effect without casting
it counts. "Potion of Speed" leaves out the lethargy "that typically occurs when
the effect ends" for its own effect only. `magic-items.md`, "Potions": "When a character mixes two potions
together, roll on the Potion Miscibility table." "Potion of Resistance": "The
GM chooses the type or determines it randomly".

[Admission](packages/battle-runtime/src/procedure-admission/held-consumable.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/owned-potion-effects-core.qnt).

## A135: A raised Strength reaches a Stat Block's saves and skills, not its printed attacks

**Assumption:** A Potion of Giant Strength raises the Strength score of any
creature that swallows it, unless that score is as high already. Everything the
engine works out from the score follows: checks, saving throws, the DC of a
grapple or shove, and a character's Unarmed Strikes and weapon attacks.

- An attack that uses another ability keeps it. A Finesse weapon, a Monk weapon
  or a pact weapon that a character attacks with using another ability can use
  Strength as well once that is at least as good. A Monk's Unarmed Strike and
  its save DC use Strength once that is the better one.
- A saving throw or skill modifier printed in a Stat Block, or in a Wild Shape
  form's, goes up by as much as the Strength modifier does.
- The attack and damage bonuses printed in a Stat Block stay as printed, and so
  does a save DC printed there. A Stat Block doesn't say which ability an
  attack uses (A113). A table that wants a stronger monster to hit harder adds
  the difference itself.
- Of several such scores, the highest counts, and a lower one takes over when
  it ends.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Potion of Giant
Strength": "your Strength score changes for 1 hour", with "no effect on you if
your Strength is equal to or greater than that score." The rules don't say how
to change the numbers printed in a Stat Block when a score changes.
`equipment.md`, "Finesse": "use your choice of your Strength or Dexterity
modifier for the attack and damage rolls." `classes.md`, Monk, "Dexterous
Attacks": "You can use your Dexterity modifier instead of your Strength
modifier".

[Score](packages/battle-runtime/src/battle-reducer/active-ability-score-floor.ts) ·
[Character attacks](packages/battle-runtime/src/battle-reducer/character-attack-ability-scores.ts) ·
[Saves and skills](packages/battle-runtime/src/battle-reducer/druid-wild-shape.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/owned-potion-effects-core.qnt).

## A136: Magic Resistance reaches the saves an effect a rule calls magical asks for

**Assumption:** Magic Resistance gives Advantage on a saving throw when the
effect that asks for the save is magical:

- a spell's saves count, both the first one and the later ones its lasting
  effect asks for, such as the save at the end of a turn that ends the effect;
- a magic item's saves count;
- a feature's saves count when a rule labels the feature or what it makes
  magical, as for the Dragonborn's Breath Weapon ("magical energy") and the
  class features taken as a Magic action. These are the features Antimagic
  Field already blocks as "other magical effects".

It doesn't count for Stunning Strike, Open Hand Technique, Cunning Strike
(nor the later saves against its poison), Deflect Attacks, Topple, or a
Grapple or Shove. It doesn't count for a Concentration saving throw either,
even when a spell dealt the damage.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, such as
"Archmage": "The archmage has Advantage on saving throws against spells and
other magical effects." `.references/srd-5.2.1/rules-glossary.md`, "Magical
Effect": "An effect is magical if it is created by a spell, a magic item, or a
phenomenon that a rule labels as magical." The Monk's and Rogue's features
carry no such label. The rules don't say what a Concentration save is against;
"Concentration" says "If you take damage, you must succeed on a Constitution
saving throw to maintain Concentration", so damage causes the save, whatever
dealt it, and what is at stake is the creature's own spell. They also don't
label the Magic action itself; the runtime takes a feature used with it as
magical, so that the same features meet Magic Resistance and Antimagic Field.

[Collector](packages/battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts).

## A140: A multiclass character's Paladin and Ranger levels round up class by class

**Assumption:** For the Multiclass Spellcaster table, a character with levels
in both Paladin and Ranger halves and rounds up each class's levels on its own
before adding them. A Paladin 1 / Ranger 1 counts as level 2, and a Paladin 3 /
Ranger 5 as level 5.

**Rules basis / gap:** `.references/srd-5.2.1/character-creation.md`,
"Multiclassing > Spellcasting," adds "Half your levels (round up) in the
Paladin and Ranger classes." It doesn't say whether two such classes are added
before or after rounding, which differs only when both levels are odd. Its
example, a Ranger 4 / Sorcerer 3, has one of the two. Rounding each class
matches the class tables: a Paladin's or Ranger's own slots at any class level
are those of a level that is half its own, rounded up.

[Ruling](packages/shared-algebras/src/multiclass-spell-slots-algebra.ts).

## A134: Compulsion's directed move comes before the creature's other movement and the end of its turn, and only a creature that moved repeats the save

**Assumption:** The caster of Compulsion may take the Bonus Action from the
turn it casts the spell. The direction it designates holds for every creature
the spell still Charms, for that creature's next turn only, and replaces an
earlier one. The caster needn't still be within 30 feet of the creatures.

On that turn the creature moves in the direction with the movement it has,
along the safest route the table supplies. It may act, take a Bonus Action and
stand up from Prone first, but it can't move in another way or end its turn
until it has made the move. It doesn't take the Dash action for it. The route
may be shorter than its movement when that is as far as the table rules it can
go, and what is left of its movement is then its own. The movement provokes
Opportunity Attacks. An order of Command for that turn comes first (A96).

A creature that can't move, or that the table rules has nowhere to go in the
direction, stays where it is. It then repeats no save, and the direction is
used up.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Compulsion": "For
the duration, you can take a Bonus Action to designate a direction that is
horizontal to you. Each Charmed target must use as much of its movement as
possible to move in that direction on its next turn, taking the safest route.
After moving in this way, a target repeats the save, ending the spell on itself
on a success." The rules don't say when in the turn the creature moves, or
whether a creature that couldn't move repeats the save. The move is owed on the
turn, so it binds what would make it impossible: spending the movement
elsewhere and ending the turn. "Its movement" is what it has, so nothing
compels an action to add to it. The save is made "after moving in this way", so
a creature that didn't move makes none.
`.references/srd-5.2.1/playing-the-game.md`, "Avoiding Opportunity Attacks",
spares a creature "moved without using your movement, action, Bonus Action, or
Reaction", and this creature uses its movement.

[Direction and pending move](packages/battle-runtime/src/battle-reducer/directed-move-discovery.ts) ·
[Movement and save](packages/battle-runtime/src/battle-reducer/directed-move-procedures.ts).

## A133: Confusion's roll tells Battle what the turn allows, and the table picks the direction and the random creature

**Assumption:** A creature that failed its save against Confusion rolls at the
start of each of its turns, the first being its next one. A creature that
fails during its own turn, such as a caster inside the Sphere, loses its Bonus
Action and Reactions at once but doesn't roll for that turn. The result decides
what Battle offers until the turn ends or the spell does:

- On a 1 it offers movement and standing up, and no action. The 1d4 result is
  on the turn, and the table moves the creature that way as far as it can go.
- On a 2 to 6 it offers neither movement nor an action.
- On a 7 or 8 it offers one melee attack with the Attack action, by a creature
  against a creature. Extra Attack, a monster's Multiattack, the Cleave mastery
  and Horde Breaker add no attack to it, a thrown weapon can't be thrown, and an
  object isn't a target. The table picks the random creature within reach, and
  ends the turn when there is none.
- On a 9 or 10 the creature chooses as usual, still without a Bonus Action.

What is neither movement nor an action stays open on every result, as under
Command's Halt (A65): the creature may change its grip, and on a 7 or 8 it may
make the weapon change that goes with the attack. A creature under two castings
of the spell makes one roll, for the most recent, and a save against each at
the end of its turn. The roll is for the whole turn, so it stands until the last
of the castings ends. When Command also has the creature approach or flee,
each effect's limits apply: a 2 to 6 leaves it no movement to obey with.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Confusion": a target
"must roll 1d10 at the start of each of its turns to determine its behavior for
that turn", and on a 7 or 8 "takes the Attack action to make one melee attack
against a random creature within reach". The text counts the attack, so
features that add attacks don't raise the number. "Combining Spell Effects" has
the most recent of equally potent castings apply; the save belongs to each
casting, since each has its own caster and Concentration. The spell doesn't say
how to pick a creature at random, or what a creature does when its direction is
blocked. Both need the map, which Battle doesn't have.

[Turn behavior](packages/battle-runtime/src/battle-reducer/rolled-turn-behavior.ts) ·
[What each result rules out](packages/battle-runtime/src/battle-reducer/rolled-turn-behavior-suppression.ts).

## A139: Stinking Cloud's Poisoned condition outlasts the cloud until the turn ends

**Assumption:** A creature that failed its save against Stinking Cloud keeps
the Poisoned condition, and can take no action or Bonus Action, until the end
of that turn, even if the cloud ends first (the caster loses Concentration, or
a strong wind disperses it).

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Stinking Cloud,"
gives the condition its own duration, "until the end of the current turn," and
the wind disperses "the cloud". It doesn't say what the end of the spell does
to a condition already given. Spells that tie the two together say so, such as
Hold Person's "for the duration".

[Ruling](packages/battle-runtime/src/battle-reducer/spells-active-effects.ts).

## A147: An area that saves on the first entry on a turn or at a turn's start saves once per turn

**Assumption:** When an area's text has a creature save when it enters "for the
first time on a turn or starts its turn there", the creature makes that save at
most once per turn, whichever comes first. A creature that saves against Web at
the start of its turn doesn't save again when it leaves the webs and comes back
on the same turn. The limit is per turn, not per round: a creature moved into the
area on another creature's turn saves then, and again at the start of its own
turn if it is still there. Web and Sleet Storm read this way, and A146 reads
Guardian of Faith the same.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Web": "The first time
a creature enters the webs on a turn or starts its turn there, it must succeed on
a Dexterity saving throw"; "Sleet Storm" has the same two triggers. The text
doesn't say whether the two add up. A creature that starts its turn in an area
is already inside, so "the first time on a turn" reads as a limit to one save per
turn. That areas such as Insect Plague add "A creature makes this save only once
per turn" is no argument against it. They save when a creature enters or ends
its turn there, so one that walks in and stays would otherwise save twice on
that turn. No area that saves at a turn's start has that sentence. Wall of Fire
acts at a turn's end without it, so there the two do add up (A152).

[Shared limit](packages/battle-runtime/src/battle-reducer/spells-active-effects.ts) ·
[Trigger timing](packages/battle-runtime/battle-runtime-area-trigger-timing.qnt).

## A141: A creature chooses to succeed on a failed saving throw after every other decision on it

**Assumption:** Legendary Resistance's choice comes once a saving throw's
rerolls and added dice are decided, on the outcome they leave. Every failed
saving throw offers it, one that fails without a roll too, such as a Stunned
creature's Dexterity save. The uses are full when the battle starts. The table
says once, when the creature joins the battle, whether it is in its lair; the
answer sets the uses of Legendary Resistance and of Legendary Actions for the
whole battle.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, such as
"Lich": "Legendary Resistance (4/Day, or 5/Day in Lair). If the lich fails a
saving throw, it can choose to succeed instead." The text doesn't say when the
creature chooses. A save that a reroll or an added die could still turn hasn't
failed yet, so the choice follows A68's sequence. "Automatically fail" (such
as `.references/srd-5.2.1/rules-glossary.md`, "Stunned") is still a failed
saving throw. The rules don't say what happens to uses already spent or left
when a creature enters or leaves its lair during a fight, or how many it spent
earlier the same day.

[Choice](packages/battle-runtime/src/battle-reducer/failed-saving-throw-success.ts) ·
[Lair](packages/battle-runtime/src/stat-block-authored-projection.ts).

## A142: Black Tentacles hurt a creature before they hold it, and each casting holds it separately

**Assumption:** A creature that fails its save against Black Tentacles takes
the damage first and is Restrained after it. If the damage ends the spell (the
caster is caught by its own tentacles and loses Concentration), nothing is
left to hold the creature. The hold stays when the creature is moved out of
the area, and a later successful save there doesn't end it. A creature that
two castings have caught is held by each: an escape, or the end of one spell,
ends only that spell's hold. A Glyph of Warding that stores the spell centers
the square on the creature that set it off, and nobody has to see the ground.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Black Tentacles":
"it takes 3d6 Bludgeoning damage, and it has the Restrained condition until
the spell ends", on "ground that you can see within range". The entry gives no
order for the damage and the condition; this takes them as written. The hold
ends with "the spell" or the check, and nothing else is named. "Glyph of
Warding": "If the spell affects an area, the area is centered on that
creature." It doesn't say whether the stored spell's sight requirement
remains; its caster may be nowhere near.

[Hold](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Area](packages/battle-runtime/src/battle-reducer/spells-resolve-area-effects.ts).

## A146: Guardian of Faith asks for one save on a turn at most, and vanishes by the damage it deals

**Assumption:** An enemy saves against the guardian once on a turn at most,
whichever comes first: entering the space within 10 feet of it, or starting its
turn there. A creature that saved as its turn started doesn't save again for
leaving and coming back that turn, but being moved in on another creature's
turn counts for that turn. The table says who is an enemy and reports both
moments. A creature already within 10 feet when the guardian appears doesn't
save for that.

The damage counted towards 60 is what the guardian deals, not what the creature
takes: 20 on a failed save and 10 on a successful one, or 10 and none against
Evasion, which changes what the save gives. The creature's Resistance,
Vulnerability, Immunity and other reductions don't change the count. An Immune
creature loses no Hit Points and still adds 20, a Resistant one loses 10 and a
Vulnerable one 40. What Temporary Hit Points absorb and what is left over at 0
Hit Points count too. The extra damage of the caster's Bestow Curse on the
creature doesn't: the curse deals it. The damage that brings the total to 60 or
past it is dealt in full, and the guardian vanishes after it. When two guardians
hold a creature, A107 decides which one it saves against, and only that one's
total rises.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Guardian of Faith":
"Any enemy that moves to a space within 10 feet of the guardian for the first
time on a turn or starts its turn there makes a Dexterity saving throw", and
"The guardian vanishes when it has dealt a total of 60 damage." The entry
doesn't say how its two moments combine on one turn. It has no save for the
guardian's appearance, where other areas name one. It doesn't say how a
creature's defenses bear on the 60, or cap the last hit. Elsewhere the rules tell
damage dealt from damage taken. The Clay, Flesh and Iron Golem and the Shambling
Mound are Immune to a type and regain Hit Points equal to its damage "dealt":
`monsters-A-Z.md`, "Clay Golem", "it takes no damage and instead regains a number
of Hit Points equal to the Acid damage dealt". `rules-glossary.md`, "Damage
Threshold", has an object that "takes no damage if 9 damage is dealt to it".
Counting the damage taken is the other reading.

[Save and damage](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Total and vanishing](packages/battle-runtime/src/battle-reducer/spells-active-effects.ts).

## A150: Conjure Animals' pack moves 30 feet over its caster's turn, once the caster has moved

**Assumption:** The caster can move the pack on its own turn only after spending
some movement on that turn. Movement spent without going anywhere counts too,
such as standing up. A move that spends none (Withdraw, a teleport, being
carried) doesn't count. The distance is the turn's: up to 30 feet in all, in one
go or in parts between the caster's own steps, however often it moves. The
pack's move takes no action and none of the caster's movement. Each part ends in
an unoccupied space the caster sees, and the table measures it.

The pack "moves within 10 feet of a creature" when its move brings it to within
10 feet of a creature that was farther away, also in passing. Only a pack moved
on this turn can do so. A creature that was already that near isn't reached
again by the pack shifting about, and the pack's appearance beside a creature
asks for no save. A creature saves once on a turn at most, whichever of the
three moments comes first, and the caster may let one pass to force a later one.
The caster must see the creature at that moment, whether or not it is near the
caster.

The table reports when the caster is within 5 feet of the pack. The report
stands until the next one, so the table reports again when either has moved.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Conjure Animals":
"when you move on your turn, you can also move the pack up to 30 feet to an
unoccupied space you can see. Whenever the pack moves within 10 feet of a
creature you can see and whenever a creature you can see enters a space within
10 feet of the pack or ends its turn there, you can force that creature to make
a Dexterity saving throw", and "A creature makes this save only once per turn."
The entry doesn't say whether a turn's move split into parts moves the pack once
or each time, what counts as moving, or whether a pack that starts near a
creature moves within 10 feet of it again. On moving, `rules-glossary.md`,
"Prone [Condition]" counts righting yourself among a creature's "movement
options". The entry has no save for the pack's appearance, where other areas
name one.

[Pack's move](packages/battle-runtime/src/battle-reducer/caster-move-reposition.ts) ·
[Save and damage](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Advantage near the pack](packages/battle-runtime/src/battle-reducer/emanation-aura-membership.ts).

## A138: A Potion of Poison is damage from whoever gives it, and what outlasts a battle is the table's

**Assumption:** A creature that swallows a Potion of Poison takes all of its
damage, whether its saving throw succeeds or fails: the save decides only the
Poisoned condition. The damage comes first, so a creature it kills makes no
save.

- A creature that gives the potion to another one deals that damage and forces
  that save. Damaging a creature it charmed can end the charm, for example. A
  creature that drinks the potion by itself is damaged by no creature.
- The engine offers no Reaction to this damage.
- What the potion passes for before somebody swallows it is left to the table.

Two effects of the other potions happen outside a battle, and the table applies
them. An Elixir of Health cures "all magical contagions", which the engine
doesn't record. For the 24 hours after a Potion of Vitality, the table enters
the highest number for each Hit Point Die the creature spends on a Short Rest.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Potion of
Poison": "you take 4d6 Poison damage and must succeed on a DC 13 Constitution
saving throw or have the Poisoned condition for 1 hour." "Elixir of Health":
"you are cured of all magical contagions." "Potion of Vitality": "For the next
24 hours, you regain the maximum number of Hit Points for any Hit Point Die you
spend." The rules don't say which creature deals the damage of a potion that
one creature administers to another.

[Poison](packages/battle-runtime/src/battle-reducer/held-potion-poison.ts) ·
[Admission](packages/battle-runtime/src/procedure-admission/held-consumable.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/owned-poison-potion-core.qnt).

## A151: A spell that takes a wand's last charge is finished before the wand's d20 is rolled

**Assumption:** When a creature casts a spell with an item's last charge, the
spell runs to its end first, with every Reaction to it. Then the creature rolls
for the item, and the current turn doesn't end until it has, even when the turn
is another creature's. A 1 destroys the item and changes nothing about the
spell: a Readied spell is still released, and an effect that lasts goes on. The
roll needs no action, so it is still made for a creature that can no longer act
or that its own spell killed. That creature's turn is over, so the roll then
comes before the next creature's turn ends.

A spell from an item has no components, so nobody can take the Reaction of
Counterspell when it is cast. A Reaction with another trigger, such as Shield
against Magic Missile, answers it as usual.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Wand of
Fireballs": "If you expend the wand's last charge, roll 1d20. On a 1, the wand
crumbles into ashes and is destroyed." It doesn't say whether that comes before
the spell's effect. "Spells Cast from Items": the spell "requires no components
unless the item's description notes otherwise." `.references/srd-5.2.1/spells.md`,
"Counterspell": the Reaction is taken "when you see a creature within 60 feet of
yourself casting a spell with Verbal, Somatic, or Material components".

[Roll](packages/battle-runtime/src/battle-reducer/held-item-spell-destruction.ts) ·
[Charges](packages/battle-runtime/src/battle-reducer/held-item-spell-charges.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/held-item-spellcasting-core.qnt).

## A156: A spell from an item uses the best of its holder's spellcasting abilities

**Assumption:** When a creature with more than one spellcasting ability casts a
spell from an item that uses its own, the engine takes the ability with the
highest modifier and asks nothing. Every spellcasting ability it has counts:
those of its classes, of Magic Initiate and of a species trait. A creature with
none uses +0.

An item that prints a save DC, a Cone or a list of options changes the spell for
as long as it lasts. A creature frightened by a Wand of Fear repeats its save
against DC 15, whatever the holder's own spell save DC is.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Spells Cast from
Items": "If the user has more than one spellcasting ability, the user chooses
which one to use with the item. If the user doesn't have a spellcasting ability,
their spellcasting ability modifier is +0 for the item". A higher modifier is
never a worse choice for the spells these items cast. "Wand of Fear": "you can
cast one of the spells (save DC 15) on the following table from it", with
"_Command_ (flee or grovel only)" and "_Fear_ (60-foot Cone)".

[Ability](packages/character-battle-runtime/src/battle-character-build-projection.ts) ·
[Item's changes](packages/battle-runtime/src/held-item-spell-access.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/held-item-spellcasting-core.qnt).

## A148: The table reports whether a creature is in the light its trait names

**Assumption:** Some Stat Block traits give a creature Disadvantage while it is
in sunlight (Sunlight Sensitivity, Sunlight Weakness) or in Bright Light (the
Cloaker's Light Sensitivity). The table reports whether such a creature is in
the light its trait names, and reports again when that changes:

- until the table reports it, a creature is in neither light, so a battle that
  starts in sunlight needs the report before the first roll, and so does a
  Druid that takes a new Wild Shape form with such a trait;
- sunlight and Bright Light are reported separately, and the battle derives
  neither from the other, though sunlight can be Bright Light, as Daylight's is;
- whether a creature that is only partly in the light counts as in it is the
  table's call;
- Initiative is rolled before the battle takes any report, so the table applies
  the trait's Disadvantage to that check itself.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Kobold
Warrior", Sunlight Sensitivity: "While in sunlight, the kobold has Disadvantage
on ability checks and attack rolls"; "Shadow", Sunlight Weakness: "While in
sunlight, the shadow has Disadvantage on D20 Tests"; "Cloaker", Light
Sensitivity: "While in Bright Light, the cloaker has Disadvantage on attack
rolls". The rules don't say what being partly in sunlight does.
`.references/srd-5.2.1/spells.md`, "Daylight": "The sunlight's area is Bright
Light". The battle stores the lights its effects shed, but no positions, weather
or other light, so it can't tell which light reaches a creature.

[Whether a creature is in a light](packages/battle-runtime/src/battle-reducer/light-exposure.ts) ·
[Light report](packages/battle-runtime/src/battle-reducer/light-exposure-report.ts).

## A153: Greater Magic Resistance decides saves against magic and the attack rolls of spells

**Assumption:** A creature with Greater Magic Resistance (the Rakshasa)
succeeds on every saving throw against a spell or other magical effect, as A136
says which those are, and rolls nothing:

- it succeeds even where a condition such as Paralyzed would fail the save;
- it may still choose to fail, as any creature can;
- the save a creature makes to attack a target under Sanctuary is one of them;
- a saving throw against a nonmagical effect, a Grapple or a Shove is rolled as
  usual, and so is one to keep Concentration.

An attack roll of a spell misses it whatever is rolled, a natural 20 included.
Those are the attack rolls a spell itself calls for. A weapon attack that a
spell makes or adds to (True Strike, Divine Smite) is the weapon's, and hits as
usual. An effect that turns a miss into a hit still can.

What the trait says of spells that observe the creature or read its mind,
creature type or alignment is left to the table.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Rakshasa",
Greater Magic Resistance: "The rakshasa automatically succeeds on saving throws
against spells and other magical effects, and the attack rolls of spells
automatically miss it." The rules don't say which wins when one rule fails a
save and another succeeds on it. `.references/srd-5.2.1/playing-the-game.md`,
"Exceptions Supersede General Rules", favors the trait over a condition every
creature can have. The same reason puts it over "Rolling 20 or 1", where a
natural 20 "hits regardless of any modifiers or the target's AC". "Saving
Throws" there: "If you don't want to resist the effect, you can choose to fail
the save without rolling."

[Saving throws](packages/battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts) ·
[Attack rolls](packages/battle-runtime/src/battle-reducer/spell-attack-roll-hits.ts).

## A157: A Hydra's heads

**Assumption:** For a creature with Multiple Heads and Reactive Heads (the
Hydra):

- At most one head dies on a turn, when the damage it has taken on that turn
  reaches 25, however far past 25 it goes. Any creature's turn counts, and each
  starts a new total. Damage that Temporary Hit Points take in its place counts;
  damage that Immunity or Resistance removes doesn't.
- When its last head dies the creature dies, whatever Hit Points it had. The
  battle records it at 0 Hit Points and treats it as dropped to 0. Returned to
  life, it has that head again, and the others stay dead until they grow back.
  Death Ward doesn't prevent that death. If the same damage would also drop the
  creature to 0 Hit Points, the spell answers that drop and ends, and the
  creature still dies.
- "Since its last turn" runs from the end of its previous turn, or from the start
  of the battle, to the end of the turn it is ending. Heads that Fire damage
  kept from growing back don't grow back on a later turn. Fire damage counts
  only if the creature took some.
- What it takes at the end of its turn is settled before its heads grow.
- It regains the 20 Hit Points once each time heads grow, not once for each
  head, and none while an effect keeps it from regaining Hit Points.
- Its Multiattack makes one Bite for each head it has when it takes the action. A
  head that dies before the last Bite doesn't take one away.
- When a creature provokes, it may make several Opportunity Attacks against that
  creature, one for each Reaction it has left. Each uses a head's extra Reaction
  before the ordinary one. The extra Reactions come back at the start of its
  turn, as the ordinary one does.
- It makes no more of them once the creature is dead or Unconscious: that
  creature no longer leaves its reach. The same goes for any other creature the
  same movement provoked.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Hydra": "Whenever
the hydra takes 25 damage or more on a single turn, one of its heads dies. The
hydra dies if all its heads are dead. At the end of each of its turns when it has
at least one living head, the hydra grows two heads for each of its heads that
died since its last turn, unless it has taken Fire damage since its last turn.
The hydra regains 20 Hit Points when it grows new heads"; "For each head the hydra
has beyond one, it gets an extra Reaction that can be used only for Opportunity
Attacks"; "The hydra makes as many Bite attacks as it has heads." The trait
doesn't say whether 50 damage kills two heads, and names one. No spell that
returns a creature to life says what becomes of its heads, but the hydra can't
live without one. The rules don't rank its death against Hit Points left over.
`.references/srd-5.2.1/spells.md`, "Death Ward", answers a target that "would
drop to 0 Hit Points", or "an effect that would kill it instantly without dealing
damage". The last head dies from damage, and the creature from having no head.
The official Sage Advice Compendium, written for the 2014 rules with the same
trait, answers that a hydra can use Reactive Heads to make multiple Opportunity
Attacks against one creature that provokes them.
`.references/srd-5.2.1/rules-glossary.md`, "Opportunity Attacks", needs a creature
that "leaves your reach using its action, its Bonus Action, its Reaction, or one
of its speeds", and "Unconscious" leaves it none of these: "You have the
Incapacitated and Prone conditions" and "Your Speed is 0 and can't increase."
`.references/srd-5.2.1/playing-the-game.md`, "Falling Unconscious", gives that
condition to a character who reaches 0 Hit Points and doesn't die. The rules
don't say what becomes of an attack the movement had already provoked.

[Heads](packages/battle-runtime/src/battle-reducer/multiple-heads.ts) ·
[Damage](packages/battle-runtime/src/battle-reducer/damage-apply.ts) ·
[Multiattack](packages/battle-runtime/src/stat-block-execution-state.ts).

## A110: The table says how far an attacker moved straight at its target

**Assumption:** For an attack that does more when the attacker "moved 20+ feet
straight toward it immediately before the hit" (the Elk's Ram), the table states
that distance with the attack's target. The engine doesn't work it out from the
movement it recorded, and with no stated distance the attack counts as made with
no such move. The extra damage and the Prone condition both need the distance and
the target's size, judged when the attack is made. A target immune to Prone still
takes the extra damage. A readied attack asks for the distance too. An
Opportunity Attack doesn't ask, but it counts a distance the table states with
the attack. The same statement decides which of two printed amounts the
Goat's and Giant Seahorse's Ram deal.

**Rules basis / gap:** `.references/srd-5.2.1/animals.md`, "Elk," gives the
distance, the size limit and the two effects in one sentence. Nothing in the
rules says what still counts as straight, or how close to the hit the move must
be, and the engine records only how far a creature moved, not along which line.

[Settling](packages/battle-runtime/src/battle-reducer/stat-block-straight-movement-rider.ts) ·
[Other damage](packages/battle-runtime/src/battle-reducer/stat-block-alternative-damage.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-straight-movement-rider.qnt).

## A128: What a Stat Block attack's grapple holds

**Assumption:** An attack that grapples on a hit holds as many creatures as its
text counts body parts: two for "from one of two claws" (the Giant Crab), and one
for "from both claws" or when no body part is named (the Crocodile's Bite). While
all of them hold a creature, the attack can still target a creature it holds, but
no other. A creature is in one grapple at a time, however it began: a hit on a
creature that is already Grappled, by this attacker or another, deals its damage
and starts no second grapple, and an Unarmed Strike can't grapple that creature
either. A grapple also ends when its grappler no longer has the attack that holds
it, as when a druid leaves a Wild Shape form.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Grappling,"
says a body part can grapple one creature at a time and can't be used "to target
another creature unless it ends the grapple." It doesn't say how many creatures an
attack holds when its stat block names no part, or whether two grapples can hold
one creature.

[Holding and targets](packages/battle-runtime/src/battle-reducer/stat-block-grapple.ts) ·
[Ending](packages/battle-runtime/src/battle-reducer/creature-state-leaves.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-grapple-on-hit.qnt).

## A129: How a Stat Block attack's condition until a turn works

**Assumption:** An attack that gives a condition "until the start of the devil's
next turn" (the Bone Devil's Infernal Sting) gives it with the hit's damage, as
one step. The target can still take a Reaction to the damage roll (Cutting
Words) before it is Paralyzed or Incapacitated, but a Reaction to the damage
dealt (Hellish Rebuke) comes after the whole step (A90), so a target the hit
leaves Incapacitated can't take one. The same step gives what else limits the
target: after the Balor's Lightning Blade it can't take Reactions, so it can't
answer that hit with Hellish Rebuke, and the Speed decreases of A137 apply at
once. "The end of its next turn" is never the turn the hit lands in. When the
same creature hits again with the same attack, the new condition replaces the
earlier one. "Until this poison ends" and "While Poisoned, the target can't
regain Hit Points" both last as long as that attack's own Poisoned condition:
when it ends early, or an effect, an aura or a worn item makes the target immune
to it, the target can regain Hit Points again. Poisoned from another source
doesn't prevent that.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md` gives the damage
and the condition in one sentence. `.references/srd-5.2.1/playing-the-game.md`
says a Reaction "takes place immediately after its trigger", but not whether
damage triggers one before the rest of the same hit. The entries don't say which
Poisoned condition a "While Poisoned" clause means.
`.references/srd-5.2.1/rules-glossary.md`, "Condition," says a condition doesn't
stack with itself, but not what a second hit does to how long it lasts.

[Giving and ending](packages/battle-runtime/src/battle-reducer/stat-block-timed-condition.ts) ·
[After the damage](packages/battle-runtime/src/battle-reducer/damage-apply.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-timed-condition-on-hit.qnt).

## A115: The table says where an attack's push or pull leaves its target

**Assumption:** For a Stat Block attack that "pushes the target up to 10 feet
straight away from itself" (the Satyr's Hooves) or pulls it straight toward
itself (the Merrow's Harpoon), the table states with the attack's target how far
the target goes and where it ends up, or that something stops it. With nothing
stated the target stays where it is. The engine checks the direction and the
distance: anything up to the printed one for "up to", and exactly the printed one
for the Shambling Mound's Charged Tendril ("pulls the target 5 feet"). It
doesn't check the place, so the table sees that the line is straight and the
space is free. The statement counts only on a hit, and only for a target within
the attack's size limit. One that names another attacker or target, or comes with
an attack that moves no target, is refused. The engine applies the movement with
the hit, before the damage, and reports it once the attack is over. It doesn't
provoke Opportunity Attacks. A push that leaves the two farther apart
than a grapple's reach ends a grapple between them: the engine adds the push to
the distance the table stated for the attack. The Balor's Prone condition and
the Fire Giant's Disadvantage don't depend on whether the target moved.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md` gives the size
limit, the direction and the distance, but not what happens when a wall or a
creature is in the way. `.references/srd-5.2.1/playing-the-game.md`,
"Opportunity Attacks," says you don't provoke one when you are "moved without
using your movement, action, Bonus Action, or Reaction." The engine keeps no map
to measure the line on.

[Pushing and pulling](packages/battle-runtime/src/battle-reducer/stat-block-forced-movement.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-forced-movement-on-hit.qnt).

## A118: When a Stat Block attack's hit calls for a saving throw, and who is an elf

**Assumption:** When an attack's hit says the target "is subjected to the
following effect" and gives a saving throw (the Ghoul's Claw), the saving throw
comes after the attack's damage. It is one of the things at the hit (A88), but
the turn's creature can't put it before the damage; other things after the
damage are ordered with it. A Reaction to the damage (Hellish Rebuke) comes
before the saving throw, so the target can still take one that the failed save
would prevent. A target the damage kills makes no saving throw; one at 0 Hit
Points that isn't dead does. An attacker that such a Reaction kills has already
hit, so the target still makes it. The condition of a failed save works as in
A129.

The engine knows the target's creature type, so an Undead target of the Ghast's
or Ghoul's Claw is never asked for the saving throw. It doesn't know who is an
elf. When the Ghoul hits, the engine asks for the saving throw and says that an
elf isn't affected; for an elf the table answers with no outcome.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md` prints the saving
throw as its own sentences after the damage: "If the target is a creature that
isn't an Undead or elf, it is subjected to the following effect."
`.references/srd-5.2.1/rules-glossary.md`, "Simultaneous Effects," would let the
turn's creature order things that happen at the same time, but the entry gives
the two one after the other. `.references/srd-5.2.1/playing-the-game.md` says a
Reaction "takes place immediately after its trigger". Elf is a species, not a
creature type, and the stat blocks of people who can be of any species (the Mage,
the Guard) don't say which one they are.

[When it comes](packages/battle-runtime/src/battle-reducer/stat-block-hit-saving-throw.ts) ·
[Making it](packages/battle-runtime/src/battle-reducer/hit-saving-throw.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-saving-throw-on-hit.qnt).

## A120: When a hit's failed saving throw has degrees, and what Petrified keeps off

**Assumption:** An attack's hit can ask for a saving throw whose failures differ
(the Homunculus's Bite, the Cockatrice's Petrifying Bite).

- The table says whether a failed roll failed by 5 or more. It judges the roll
  that stands, after any reroll and added dice. A target that fails without a
  roll has no total, so it gets the ordinary failure.
- The Homunculus's Poisoned until a turn and its Poisoned for 1 minute can both
  last. A later, lesser failure doesn't shorten the minute, and what wakes the
  target is that Bite's damage, not the failure. A later failure by 5 or more
  starts the minute again and knocks the target out again. Ending Poisoned ends
  the Unconscious that depends on it. A target immune to Poisoned gets neither;
  one immune only to Unconscious is Poisoned for the minute.
- The target repeats the Cockatrice's save only while the first failure's
  Restrained lasts. A target bitten on its own turn repeats it at the end of its
  following turn. A dead creature takes no turn (A73), so one that dies before
  that save and is revived repeats it at the end of the first turn it takes; so
  does a creature under Sleep. Another bite starts at its own first failure. A
  target immune to Petrified is no longer Restrained after its second failure.
- A creature that was Poisoned before it was Petrified isn't affected by Poisoned
  while it is Petrified, and is again afterwards if the poison still lasts.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Homunculus,"
prints "Failure by 5 or More: The target has the Poisoned condition for 1 minute.
While Poisoned, the target has the Unconscious condition, which ends early if the
target takes any damage," and "Cockatrice" prints "The target repeats the save at
the end of its next turn if it is still Restrained" and "Second Failure: The
target has the Petrified condition, instead of the Restrained condition, for 24
hours." They don't say how much an automatic failure fails by, or what a second
bite does. `.references/srd-5.2.1/rules-glossary.md`, "Petrified," gives
"Immunity to the Poisoned condition" without saying what happens to a poison
already there; "Immunity" says it "doesn't affect you in any way", which this
model reads as for as long as the Immunity lasts.

[What each failure gives](packages/battle-runtime/src/battle-reducer/stat-block-timed-condition.ts) ·
[The table's answer](packages/battle-runtime/src/battle-reducer/saving-throw-outcome-check.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-graded-saving-throw-on-hit.qnt) ·
[Petrified](packages/shared-algebras/proofs/rule-core/petrified-defenses.qnt).

## A122: A hit's Poisoned that the target saves against each turn

**Assumption:** An attack's hit can give a condition that hurts the target while
it lasts and that the target saves against at the end of each of its turns (the
Pit Fiend's Bite).

- The table rolls the 6d6 Poison damage at the start of each of the target's
  turns, whether the Bite's own damage was rolled or printed.
- "After 1 minute, it succeeds automatically" is how long the effect lasts: it
  ends 1 minute after the hit, with no saving throw left to make.
- The same Pit Fiend's later failed save takes the place of the effect and
  starts the minute again. A success against a later Bite changes nothing.
  Another Pit Fiend's Bite is an effect of its own, with its own damage and its
  own saves.
- The damage and the ban on regaining Hit Points follow this Bite's Poisoned.
  Whatever ends that Poisoned ends them and the saves. They stop while the target
  is immune to Poisoned or Petrified; the target still repeats the save then,
  which can end the effect before the Immunity does.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Pit Fiend,"
prints "While Poisoned, the target can't regain Hit Points and takes 21 (6d6)
Poison damage at the start of each of its turns, and it repeats the save at the
end of each of its turns, ending the effect on itself on a success. After 1
minute, it succeeds automatically." It doesn't say what a second failed save
does. `.references/srd-5.2.1/rules-glossary.md`, "Condition," says a condition
"doesn't stack with itself", which leaves open whether two creatures' damage
does; "Damage Notation" lets the GM use the static number or the roll for any
damage. "While Poisoned" could also mean Poisoned by anything; A129 reads such
clauses as about the attack's own condition.

[What the failure gives](packages/battle-runtime/src/battle-reducer/stat-block-timed-condition.ts) ·
[The damage and the save](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-condition-until-end-turn-save-on-hit.qnt).

## A124: A wound that loses Hit Points each turn

**Assumption:** An attack's hit can leave a wound that loses Hit Points at the
start of each of its target's turns until something closes it (the Bearded
Devil's Infernal Glaive).

- Hit Points lost to the wound aren't damage. Temporary Hit Points don't absorb
  them, Resistance and other damage reductions don't lower them, they call for no
  Concentration saving throw, and they wake no one. However many they are, they
  don't kill a character outright.
- Dropping to 0 Hit Points this way does what any drop to 0 does, so Death Ward
  and Relentless Endurance answer it.
- A creature with 0 Hit Points has none to lose: it suffers no Death Saving
  Throw failure and the table rolls nothing. It is still wounded.
- The table rolls the 1d10 each turn, whether the Glaive's own damage was rolled
  or printed.
- A creature has one infernal wound at most, whichever devil gave it, and makes
  no saving throw against the Glaive while it has one. The wound doesn't depend
  on the devil that gave it, and stays open when that devil leaves the battle.
- "After a spell restores Hit Points to the target" means Hit Points that the
  target regains from the spell: a casting's healing, the healing from a spell's
  damage (Vampiric Touch) and Aura of Life's 1 Hit Point. A spell that restores
  none, because the target has all its Hit Points or can't regain any, leaves the
  wound open. So does healing from a class feature, a potion or a magic item's
  own charges, and Aid, which raises Hit Points without restoring them.
- Stanching takes the whole action and isn't a Utilize action. The table says
  whether another creature is within 5 feet. A dead creature's wound can't be
  stanched.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Bearded Devil,"
prints "the target loses 5 (1d10) Hit Points at the start of each of its turns"
where other stat blocks print "takes ... damage". `playing-the-game.md`, "Lose
Temporary Hit Points First" and "Damage at 0 Hit Points," and
`rules-glossary.md`, "Concentration" and "Resistance," all speak of damage. The
rules don't say how a loss that isn't damage meets them.

[Giving and closing the wound](packages/battle-runtime/src/battle-reducer/wounds.ts) ·
[The loss each turn](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts) ·
[Stanching](packages/battle-runtime/src/battle-reducer/stanch-wound.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-wound-on-hit.qnt).

## A131: A hit's Poisoned whose saves come after the battle

**Assumption:** An attack's hit can give a Poisoned condition that its target
saves against only much later: every 24 hours (the Death Dog's Bite) or whenever
it finishes a Long Rest (the Otyugh's Bite).

- No turn in a battle ends that Poisoned. Whatever removes the condition does,
  and the target takes it out of the battle otherwise.
- The Death Dog's "Subsequent Failures" are failures of the save the target
  repeats every 24 hours. Another bite in the battle calls for its own save, and
  a target already Poisoned that fails it is no worse off: its Hit Point maximum
  doesn't decrease.
- The later saves are for the table, and so is what their failures do. The
  attack says which save comes, its DC, when, and what a failure costs
  (`laterSave`), but the engine doesn't ask for them at a Long Rest or as days
  pass. A Character Sheet keeps the Poisoned condition but not where it came
  from, and a completed Long Rest restores the sheet's whole Hit Point maximum,
  which the table corrects.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Death Dog,"
prints "First Failure: The target has the Poisoned condition. While Poisoned,
[...] it repeats the save every 24 hours that elapse, ending the effect on itself
on a success. Subsequent Failures: The Poisoned target's Hit Point maximum
decreases by 5 (1d10)." It doesn't say whether a failed save against a second
bite is a subsequent failure. The entry speaks of failures right after the
repeated save, A120 starts another Cockatrice bite at its own first failure, and
`rules-glossary.md`, "Condition," says a condition "doesn't stack with itself".
"Otyugh" prints a save only "[w]henever the Poisoned target finishes a Long
Rest".

[Giving the condition](packages/battle-runtime/src/battle-reducer/stat-block-timed-condition.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-timed-condition-on-hit.qnt).

## A137: Each hit's Speed decrease applies

**Assumption:** An attack whose hit decreases a creature's Speed by 10 feet
"until the end of its next turn" (the Frost Giant's Great Bow, the Merfolk
Skirmisher's Ocean Spear) decreases it again on every hit. A creature hit by both
Great Bow attacks of the Frost Giant's Multiattack has 20 feet less Speed.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md` states no overlap
for these attacks, and the SRD has no general rule for two uses of one feature on
the same creature (A82). Where the SRD wants a limit it prints one:
`.references/srd-5.2.1/equipment.md`, "Slow," says "the Speed reduction doesn't
exceed 10 feet" when a creature is hit more than once.

[Decreasing Speed](packages/battle-runtime/src/battle-reducer/stat-block-attack-limit.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-short-lived-effect-on-hit.qnt).

## A145: When the attack a hit grants can be made

**Assumption:** When the Allosaurus's Claws hit after a straight move of 30 feet,
"the allosaurus can make one Bite attack against" the target. That Bite costs no
action, and the Allosaurus can make it at any time before its turn ends, also
after it moves; the table judges whether the target is still within reach. It is
an ordinary attack otherwise, with Advantage against the Prone target. Three
cases are readings too:

- Claws made on another creature's turn, as an Opportunity Attack or a readied
  attack, knock the target Prone but grant no Bite: the Allosaurus's Reaction
  paid for one attack.
- An Allosaurus under Slow, which "can make only one attack if it takes the
  Attack action", gets no Bite.
- A target immune to Prone can still be bitten.

**Rules basis / gap:** `.references/srd-5.2.1/animals.md`, "Allosaurus," gives the
Prone condition and the Bite in one sentence and says neither when the Bite is
made nor what it costs. `rules-glossary.md`, "Opportunity Attacks," gives the
Reaction "one melee attack". `spells.md`, "Slow," limits the attacks of the
Attack action and doesn't mention an attack that a hit grants.

[Granting and spending](packages/battle-runtime/src/battle-reducer/stat-block-hit-granted-attack.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-straight-movement-rider.qnt).

## A144: What burning means for a creature

**Assumption:** An attack's hit can set a creature or an object on fire (the Fire
Elemental's Burn, the Magmin's Touch).

- A creature is burning or it isn't. A second fire adds nothing to the first: the
  creature takes 1d4 Fire damage at the start of each of its turns, however many
  attacks set it on fire.
- The fire doesn't depend on the monster that started it, and burns on when that
  monster leaves the battle. It has no duration, and it burns on when the
  creature has 0 Hit Points. Its later damage is no creature's: it doesn't end
  an effect that ends when that monster or its allies damage the target, and
  nobody counts as having reduced the target to 0 Hit Points.
- Extinguishing the fire takes the whole action. A creature that is already Prone
  can do it too, and only rolls on the ground. A creature that can't have the
  Prone condition can't do it.
- A creature with a Speed of 0 can do it. The limit on dropping Prone is for the
  free drop during a move, and this one is part of an action.
- A creature with Immunity to Fire damage can burn, and takes none.
- The table says when a fire is doused, submerged or suffocated. Another
  creature's help, such as throwing water, is for the table too.
- The table says whether an object the attack targets is flammable, and whether
  it is worn or carried. The battle then says whether the object starts burning,
  and the table tracks its damage after that.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Burning
[Hazard]," says a "burning creature or object takes 1d4 Fire damage at the start
of each of its turns" and that "you can extinguish fire on yourself by giving
yourself the Prone condition and rolling on the ground." It doesn't mention a
second fire, a creature that is already Prone or can't be, or who douses the
fire. An object has no turns.

[Starting the fire](packages/battle-runtime/src/battle-reducer/burning.ts) ·
[Who can put it out](packages/battle-runtime/src/battle-reducer/extinguish-fire-policy.ts) ·
[Putting it out](packages/battle-runtime/src/battle-reducer/extinguish-fire.ts) ·
[The damage](packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-burning-on-hit.qnt).

## A149: One choice gives the Half-Dragon its Resistance and its Claw's damage

**Assumption:** The GM chooses the Half-Dragon's Draconic Origin once, before the
battle starts, with the `chosenDamageType` of its combatant input. That damage
type is its Resistance and the type of the 2d6 damage its Claw deals, and it
doesn't change during the battle. A battle doesn't start with a Half-Dragon whose
choice is open, or with a type that the trait doesn't list.

The Dragon Turtle's Bite needs no choice from the table. "Being underwater
doesn't grant Resistance to this Fire damage" is a fact of the Stat Block, and the
battle gives no creature Resistance to Fire damage for being underwater, so the
Bite's Fire damage is already right. A host that adds that Resistance itself must
leave damage with `resistanceNotGrantedBy: "being_underwater"` out of it.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Half-Dragon,"
Draconic Origin: "The half-dragon is related to a type of dragon associated with
one of the following damage types (GM's choice): Acid, Cold, Fire, Lightning, or
Poison. This choice affects other aspects of the stat block." It doesn't say when
the GM chooses. `playing-the-game.md`, "Underwater Combat": "Anything underwater
has Resistance to Fire damage."

[Choice](packages/battle-runtime/src/stat-block-damage-type-choice.ts) ·
[Drain by type](packages/battle-runtime/src/battle-reducer/attack-damage-events.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-damage-type-choice.qnt).

## A154: How an attached monster moves, comes off and suffocates its target

**Assumption:** A hit attaches the Stirge, the Cloaker or the Darkmantle to its
target.

- The attached monster is on its target and moves with it. It must detach itself
  before it moves in any other way, so while it is attached it has no movement
  for anything but detaching.
- A Darkmantle's Speed is 0 because it is attached, so that doesn't stop it from
  spending 5 feet to detach itself. A Speed of 0 for any other reason does.
- "A creature within 5 feet of it" is read as within 5 feet of the monster, which
  the table says. Within 5 feet of the target is the other reading; the two
  differ only when the target is Large or larger. The Darkmantle's target is the
  only creature that can take an action to detach it.
- Being attached ends when the monster is detached, when either of the two dies,
  leaves the battle or is taken off the battlefield (Banishment), or when the
  table rules that something moved them apart, such as teleportation or a push.
  An Incapacitated monster stays attached.
- Any number of monsters can be attached to one creature.
- The size limits count when the attack hits. A later change of size detaches or
  uncovers nothing.
- The Cloaker halves what is left of the damage after its own Resistances,
  Immunities and Vulnerabilities. "The same amount of damage" is read as that
  halved amount. Its target takes exactly that, with no Resistance of its own,
  even from the blow that kills the Cloaker. The target makes its own save to
  maintain Concentration, and can use Relentless Endurance wherever the battle
  offers it to the creature that is dealt the damage.
- A Darkmantle that is attached but doesn't cover its target covers it on a later
  hit with Advantage, which being attached gives it.
- A covered creature suffocates at once, with no breath to hold. It gains a level
  of Exhaustion at the end of each of its turns, one level however many monsters
  cover it, unless it has Immunity to Exhaustion. It loses the levels it gained
  this way when nothing covers it any more, also when it has died: if it is
  brought back, it can breathe.
- Gaining the sixth level is "an effect that would kill it instantly without
  dealing damage", so Death Ward negates it and ends. The creature stays at five
  levels, and dies a turn later if it is still covered.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Stirge,"
"Cloaker" and "Darkmantle." Only the Darkmantle's text says that it "moves with
the target," and none says when being attached ends without anyone detaching the
monster. The Cloaker "halves the damage it takes (round down), and the target
takes the same amount of damage," without a word on Resistance or on which
amount. `playing-the-game.md`, "Order of Application," puts "multipliers" before
Resistance, but the damage the Cloaker takes is what its defenses leave.
`rules-glossary.md`, "Exhaustion [Condition]": "You die if your Exhaustion level
is 6," which doesn't say whether that is an effect `spells.md`, "Death Ward",
can negate. `rules-glossary.md`, "Suffocation [Hazard]": "A creature can hold its
breath for a number of minutes equal to 1 plus its Constitution modifier"; but
the Darkmantle's target "is suffocating" while it is covered.

[Attaching](packages/battle-runtime/src/battle-reducer/stat-block-attachment.ts) ·
[What it limits](packages/battle-runtime/src/battle-reducer/attachments.ts) ·
[When it ends](packages/battle-runtime/src/battle-reducer/monster-holds.ts) ·
[Who can detach it](packages/battle-runtime/src/battle-reducer/detach-monster-policy.ts) ·
[Detaching](packages/battle-runtime/src/battle-reducer/detach-monster.ts) ·
[Suffocating](packages/battle-runtime/src/battle-reducer/suffocation.ts) ·
[Shared damage](packages/battle-runtime/src/battle-reducer/damage-apply.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-attach-on-hit.qnt).

## A158: When a rug smothers its target, and what a grapple against teleporting stops

**Assumption:** The Animated Rug of Smothering's hit asks whether it smothers its
target, once the hit is settled and before any damage is rolled.

- It asks only when the grapple would take hold: the target is Medium or smaller,
  isn't Immune to the Grappled condition and isn't already Grappled (A128). Any
  other hit deals its damage.
- A hit that smothers deals no damage at all, from any source.
- While the rug holds a creature this way it can't make the attack at all, not
  against that creature and not as an Opportunity Attack or a readied attack.
- The target takes the damage at the start of its own turns, not when the grapple
  starts. It suffocates and shares the rug's damage as A154 says for the
  Darkmantle's and the Cloaker's targets.
- Everything the rug does to its target ends with the grapple, however it ends.
- A creature that the Tarrasque's Bite holds can't cast a spell that only
  teleports its caster, such as Misty Step: it isn't offered. The table rules on
  any other teleportation.

**Rules basis / gap:** `.references/srd-5.2.1/monsters-A-Z.md`, "Animated Rug of
Smothering," Smother: "the rug can give it the Grappled condition (escape DC 13)
instead of dealing damage," and "While grappling the target, the rug can't take
this action." It doesn't say when the rug decides, or what an attack outside its
turn can do. "Tarrasque," Bite: "Until the grapple ends, the target has the
Restrained condition and can't teleport." It doesn't say whether the target can
still spend a spell slot on a teleport that fails.

[The choice](packages/battle-runtime/src/battle-reducer/stat-block-smothering.ts) ·
[The grapple](packages/battle-runtime/src/battle-reducer/stat-block-grapple.ts) ·
[What it does and when it ends](packages/battle-runtime/src/battle-reducer/monster-holds.ts) ·
[Rule](packages/shared-algebras/proofs/rule-core/stat-block-smothering-grapple.qnt).

## A159: A Wand of Paralysis targets any creature its holder sees, and its last charge is rolled for after the save

**Assumption:** The wand's holder can choose any living creature it sees within
60 feet, itself included, unless the creature is behind Total Cover, even cover
that can be seen through. The save comes first, then the d20 of a last charge,
and both take effect together. A 1 destroys the wand and leaves its target
Paralyzed. So does the holder's leaving the battle: the condition lasts its
minute without the holder or the wand.

When a creature that a wand has Paralyzed fails its save against the same wand
again, the minute starts again and the earlier effect ends. Two wands each give
the condition for their own minute.

The ray is magical but not a spell. Magic Resistance applies to the save and to
each repeated save, and Counterspell doesn't answer it.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Wand of
Paralysis": the ray streaks "toward a creature you can see within 60 feet of
yourself. The target must succeed on a DC 15 Constitution saving throw or have
the Paralyzed condition for 1 minute." "If you expend the wand's last charge,
roll 1d20. On a 1, the wand crumbles into ashes and is destroyed." It doesn't
say which comes first, or what a second failed save does.
`.references/srd-5.2.1/playing-the-game.md`, "Cover": a target with Total Cover
"Can't be targeted directly".

[Save](packages/battle-runtime/src/battle-reducer/held-item-saving-throw.ts) ·
[Charge](packages/battle-runtime/src/battle-reducer/held-item-charge-activation.ts) ·
[Rule core](packages/shared-algebras/proofs/rule-core/held-item-saving-throw-core.qnt).

## A152: Wall of Fire burns a creature on entering the wall and again when its turn ends by it

**Assumption:** After Wall of Fire has appeared, a creature takes its damage
when it enters the wall for the first time on a turn, and again when it ends
its turn inside the wall or within 10 feet of the side that burns. So a
creature that enters the wall and ends the same turn by it burns twice, whether
it stops inside the wall or past it on the burning side. Each of the two happens
once a turn at most: leaving the wall and entering it again on the same turn
adds nothing, and the end of a turn inside the wall is one burn although both
sentences name it. A move on another creature's turn counts separately. The save
as the wall appears is apart from both, so a creature that made it can still be
burned later on the same turn. Entering the space near the burning side does
nothing until the turn ends; only the wall itself burns on entry. The damage
after the wall has appeared comes without a save, so Evasion doesn't reduce it.
The table knows where the wall stands, whether it is straight or a ring, which
side burns, and that it is opaque when it says who sees whom. A Glyph of Warding
that stores the spell centers the wall on the creature that set it off.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Wall of Fire": "One
side of the wall ... deals 5d8 Fire damage to each creature that ends its turn
within 10 feet of that side or inside the wall. A creature takes the same damage
when it enters the wall for the first time on a turn or ends its turn there."
The entry doesn't say how the two add up. Entering an area and ending the turn
there are two moments of one turn, so an area that acts at both acts twice
unless its text says otherwise. Insect Plague has the same two triggers and adds
"A creature makes this save only once per turn"; Wall of Fire has no such
sentence. "For the first time on a turn" limits only entering the wall. Web and
Sleet Storm act at a turn's start instead, and save once (A147). Both sentences
of Wall of Fire name the end of a turn inside the wall, so they are one burn
there. "Evasion" applies to an effect "that allows you to make a Dexterity
saving throw to take only half damage". "Glyph of Warding": "If the spell
affects an area, the area is centered on that creature."

[Damage](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Limit](packages/battle-runtime/src/battle-reducer/same-spell-area-overlap.ts) ·
[Area](packages/battle-runtime/src/battle-reducer/spells-resolve-area-effects.ts).

## A155: The table says which shots Wind Wall deflects, and a deflected shot rolls to hit and misses

**Assumption:** The table decides whether an attack's target is behind the wall
and whether its projectile is ordinary, and names the wall in the attack's
target facts when both are true. The runtime then checks that the wall still
stands and that the attack is a ranged one. The attacker still makes the attack
roll: it misses even on a natural 20, and its ammunition is spent. As after any
failed roll, the attacker can roll a Bardic Inspiration die, which is spent and
can't turn this miss into a hit. A feature that turns a miss into a hit, such as
the Boon of Combat Prowess, still does, and that hit is a Critical Hit on a
natural 20. Boulders hurled by Giants or siege engines are the table's to leave
alone, and so are thrown weapons and magic ammunition if it doesn't count them
as ordinary projectiles. The attack roll of a spell launches no ordinary
projectile, so it can't name the wall. A weapon attack that a spell makes, such
as True Strike with a bow, is the weapon's (A153), so it can.

The wall harms a creature only as it appears; entering it later or ending a
turn in it does nothing. A higher slot adds nothing. The table lays out the
wall, in whatever shape its path along the ground takes. It also says what the
wind stops: gases, creatures in gaseous form, and Small or smaller flyers and
objects. A Glyph of Warding that stores the spell centers the wall on the
creature that set it off.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Wind Wall": "When
the wall appears, each creature in its area makes a Strength saving throw";
"Arrows, bolts, and other ordinary projectiles launched at targets behind the
wall are deflected upward and miss automatically. Boulders hurled by Giants or
siege engines, and similar projectiles, are unaffected." The entry doesn't
define an ordinary projectile, say whether a thrown weapon or a +1 arrow is
one, or say whether the attack roll is still made. `rules-glossary.md`,
"Critical Hit": "If you roll a 20 on the d20 for an attack roll, you score a
Critical Hit, and the attack hits regardless of any modifiers or the target's
AC." `playing-the-game.md`, "Exceptions Supersede General Rules", puts the wall
over that, as it does the Rakshasa's trait (A153). `classes.md`, "Bardic
Inspiration": "when the creature fails a D20 Test, the creature can roll the
Bardic Inspiration die". "Boon of Combat Prowess" works "When you miss with an
attack roll". Neither makes an exception for a miss that is automatic. "Glyph of
Warding": "If the spell affects an area, the area is centered on that creature."

[Deflection](packages/battle-runtime/src/battle-reducer/projectile-deflection.ts) ·
[Save](packages/battle-runtime/src/battle-reducer/persistent-area-save-damage.ts) ·
[Area](packages/battle-runtime/src/battle-reducer/spells-resolve-area-effects.ts).

## A160: A hit that knocks a walking creature Prone stops its move

**Assumption:** A creature that a Reaction to its move knocks Prone (a Dire
Wolf's Opportunity Attack) stops where it was hit, like one whose Speed the hit
makes 0. The declared move isn't made and spends no movement, the part walked
before the hit included, because the engine doesn't know how long that part was.
The creature keeps the movement it had, to right itself or to crawl. A move
declared as a crawl goes on. A second creature whose Opportunity Attack the same
walk provoked still makes it: with Advantage against the Prone walker, and also
when the first hit made the walker's Speed 0, but not when it left the walker
dead or Unconscious (A157). A creature that was following
Command's Approach or Flee, or fleeing from Fear or Turn Undead, is asked for its
route again. A flying creature that such a hit makes Unconscious, or whose Fly
Speed it ends, stops the same way, and falls once the attacks that the move had
already provoked are over.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Prone": "Your
only movement options are to crawl or to spend an amount of movement equal to
half your Speed (round down) to right yourself and thereby end the condition."
`.references/srd-5.2.1/playing-the-game.md`, "Opportunity Attacks": "The attack
occurs right before it leaves your reach." `.references/srd-5.2.1/rules-glossary.md`,
"Flying": "you fall if you have the Incapacitated or Prone condition or your Fly
Speed is reduced to 0." The rules don't say what becomes of the rest of a declared
move, or of another attack it had already provoked, or whether that attack comes
before the fall.

[Movement](packages/battle-runtime/src/battle-reducer/battle-movement.ts) ·
[Command, Fear and Turn Undead](packages/battle-runtime/src/battle-reducer/compelled-behavior-procedures.ts).

## A164: Sculpt Spells counts the level a spell is cast at, and which saves offer its choice

**Assumption:** Sculpt Spells protects up to 1 plus the level the spell is
cast at: Burning Hands cast with a level 2 slot protects up to 3 creatures. The
caster may choose none. A protected creature succeeds without rolling, even
where a condition would fail the save for it, as A75 reads Careful Spell, and
takes no damage where a success halves it. One that Careful Spell protects too
is protected once. A creature in an Antimagic Field can't be chosen, since the
spell can't affect it.

Only creatures the caster can see can be chosen, by the shared sight decision
of A106 with the caster's own senses: with Darkvision it can protect an ally in
the dark. Before the table places them, the choice leaves out a creature no
place could let the caster see, such as an Invisible ally. With nobody left to
choose there is no question: for a Blinded Evoker, or when a single-target
spell's target is one the Evoker can't see. The table's sight facts on a chosen
creature's `spellTarget` entry, with the Evoker as its caster, can rule it out
too, and the question names the creatures that only those facts can settle.
Sight counts when the question is asked, as the spell is cast or released, and
not at a later save. Careful Spell asks for no sight: it still offers every
creature the spell can affect.

**Gap:** an area spell's opening question, as the battle lists the cast or the
release, doesn't count Blindsight or Truesight. It can leave out a creature that
only such a sense shows, or not be asked. The cast itself counts them: it accepts
that creature, and asks for the choice even after the save. A creature whose
rolled save was already given then can't be protected.

An area spell asks before the save, and so before the table says which creatures
the spell affects. A protected creature the save outcome doesn't name wasn't
affected: protecting it did nothing, the choice isn't made again, and the cast
goes on. The choices of Careful Spell and Heightened Spell read the same, and
the Sorcery Points stay spent. Heightened Spell's choice can count later: its
target still has Disadvantage on its later saves against that Grease or Gust of
Wind. So can Sculpt Spells' choice, for Gust of Wind (below). When Sculpt
Spells asks:

- an Evocation spell whose casting makes the creatures in its area save asks as
  it is cast: Burning Hands, Fireball, Faerie Fire, Gust of Wind;
- a single-target Evocation spell, Sacred Flame for one, asks after its target.
  That is the one creature it affects, so it is the only choice: the caster may
  spare the creature it aims at. The feature protects "other creatures", so a
  caster that aims at itself isn't asked;
- Gust of Wind keeps the choice for the later saves of its Line: a protected
  creature that the cast affected succeeds without rolling when it ends a turn
  in the Line, also after the Line changed direction. One the cast didn't affect
  stays unprotected, and rolls. Careful Spell covers only the save of the cast:
  it says "its saving throw against the spell", and Sculpt Spells "their saving
  throws against the spell";
- a Readied one asks as it is released, when its caster takes the Reaction and
  the creatures it affects are known;
- one stored in a glyph never asks: it affected no creature when it was cast,
  and as it takes effect nobody casts it.

The feature covers these saves too, but they offer no choice yet: the save as a
Wall of Fire, a Wind Wall or a Moonbeam appears, and their later saves; Hellish
Rebuke's save, cast as a Reaction; and Searing Smite's saves.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Sculpt Spells":
"When you cast an Evocation spell that affects other creatures that you can
see, you can choose a number of them equal to 1 plus the spell's level. The
chosen creatures automatically succeed on their saving throws against the
spell". `.references/srd-5.2.1/spells.md`, "Using a Higher-Level Spell Slot":
"When a spellcaster casts a spell using a slot that is of a higher level than
the spell, the spell takes on the higher level for that casting." So "the
spell's level" is the cast level. The feature doesn't say when the choice for a
Readied or a stored spell is made. `.references/srd-5.2.1/rules-glossary.md`,
"Ready": "you cast it as normal (expending any resources used to cast it) but
hold its energy, which you release with your Reaction when the trigger occurs."
`.references/srd-5.2.1/spells.md`, "Glyph of Warding": "The spell being stored
has no immediate effect when cast in this way."

[Choice](packages/battle-runtime/src/battle-reducer/spell-save-protected-creatures.ts) ·
[Routes](packages/battle-runtime/src/battle-reducer/saving-throw-metamagic-holes.ts) ·
[Save](packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts) ·
[Sight](packages/battle-runtime/src/battle-reducer/visible-creature-choice.ts).

## A165: The damage type of an Empowered Strike is chosen when the attack is declared

**Assumption:** A Monk with Empowered Strikes chooses Force or the normal damage
type together with the attack, before the attack roll. Discovery offers one
Unarmed Strike for each type. A Retaliation offers one attack for each type, and
so does an Opportunity Attack (A194). A readied strike names its type when it is
readied. On the Monk's own turn this costs nothing: no roll or answer between
the declaration and the damage tells the player more about the target's
defenses. The type is also chosen for an attack that then misses. A readied
strike does lose something. Its type is fixed before the trigger, when the
player may not know which creature will be hit, so a strike readied as
Bludgeoning can't turn to Force against a creature with Resistance to
Bludgeoning.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:5204`, "Empowered
Strikes": "Whenever you deal damage with your Unarmed Strike, it can deal your
choice of Force damage or its normal damage type." The choice belongs to the
moment the damage is dealt, so the assumption is stricter than the text for a
readied strike. Shillelagh and Pact of the Blade offer their damage types the
same way.

[Options](packages/battle-runtime/src/battle-reducer/statblock-attacks.ts) ·
[Flurry of Blows](packages/battle-runtime/src/battle-reducer/monk-focus-discovery.ts) ·
[Ready](packages/battle-runtime/src/battle-reducer/ready.ts).

## A166: What a creature did in Aura of Courage counts once Abjure Foes limits it again

**Assumption:** Abjure Foes limits a creature to one of move, action or Bonus
Action while its Frightened condition has an effect. In Aura of Courage, or with
any other Immunity to Frightened, the creature has all three, even when it did
its one before it entered the aura that turn. If it leaves the aura while Abjure
Foes lasts, the limit is back at once. What it already did that turn then counts:
a creature that moved or acted in the aura does nothing more that turn, and one
that did neither still has its one.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:5706`, "Abjure Foes":
"While Frightened in this way, a target can do only one of the following on its
turns: move, take an action, or take a Bonus Action."
`.references/srd-5.2.1/classes.md:5710`, "Aura of Courage": "If a Frightened ally
enters the aura, that condition has no effect on that ally while there." So the
condition stays on the ally, and the limit follows its effect. The text doesn't
say whether what the ally did while the condition had no effect counts toward the
one. The limit is on what a creature does on its turn, so the model counts it.

[Limit](packages/battle-runtime/src/battle-reducer/turn-action-bar.ts) ·
[Conditions](packages/battle-runtime/src/battle-reducer/combatant-conditions.ts).

## A178: A limited use spent outside a battle keeps only its Temporary Hit Points

**Assumption:** Outside a battle, the Character Sheet spends one use of a
limited-use feature that a character uses on itself with a Bonus Action and
whose other effects the table tracks: Rage, Innate Sorcery, Adrenaline Rush,
Draconic Flight, Large Form and Stonecunning. The use stays spent until the rest
that restores it, and the next battle starts with the uses that are left. Of the
benefits, the sheet keeps only Temporary Hit Points, which it sets to the higher
of the old and the new amount. The Resistances, Speeds, size, senses, Advantage
and the like, and the Dash of Adrenaline Rush, are the table's. A benefit that
still lasts doesn't carry into a battle: to have it there, start the battle
first and use the feature in it. The sheet refuses a use the character can't
make: none left, Heavy armor for Rage, or a character who is Incapacitated or at
0 Hit Points.

These are limits of the sheet, not rules:

- it can't do a feature with a target, a save, a transformation or healing yet
  (Breath Weapon, Wild Shape, Second Wind). Nothing in the SRD keeps these in a
  battle;
- a Sorcerer of level 7 can use Innate Sorcery without a use left for 2 Sorcery
  Points (Sorcery Incarnate). The sheet refuses that, and says that a battle can;
- a Berserker of level 6 who enters a Rage loses the Charmed and Frightened
  conditions (Mindless Rage). The sheet keeps them, and the table removes them;
- Rage ends Concentration, but a Find Familiar Ritual under way stays on the
  sheet;
- it doesn't check that a Goliath has a big enough space for Large Form.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:236`, "Rage": "You can
enter it as a Bonus Action if you aren't wearing Heavy armor."
`.references/srd-5.2.1/classes.md:7629`, "Innate Sorcery": "As a Bonus Action,
you can unleash that magic for 1 minute".
`.references/srd-5.2.1/character-origins.md:160`, "Draconic Flight": "As a
Bonus Action, you sprout spectral wings on your back that last for 10 minutes".
`.references/srd-5.2.1/character-origins.md:275`, "Large Form": "you can change
your size to Large as a Bonus Action if you're in a big enough space."
`.references/srd-5.2.1/character-origins.md:317`, "Adrenaline Rush": "You can
take the Dash action as a Bonus Action. When you do so, you gain a number of
Temporary Hit Points equal to your Proficiency Bonus."
`.references/srd-5.2.1/rules-glossary.md:927`, "Incapacitated": "You can't take
any action, Bonus Action, or Reaction." `.references/srd-5.2.1/classes.md:7710`,
"Sorcery Incarnate": "If you have no uses of Innate Sorcery left, you can use it
if you spend 2 Sorcery Points when you take the Bonus Action to activate it."
`.references/srd-5.2.1/classes.md:361`, "Mindless Rage": "If you're Charmed or
Frightened when you enter your Rage, the condition ends on you." None of these
needs a battle, but the sheet has no place for a timed effect outside one, so the
table keeps it.
`.references/srd-5.2.1/playing-the-game.md:1262`, "They Don't Stack": "you
decide whether to keep the ones you have or to gain the new ones." The sheet
keeps the higher amount, as Tireless does.

[Spend](packages/character-sheet-runtime/src/limited-use-spend.ts) ·
[Operation](packages/mcp/src/character-session-resource-operation.ts).

## A179: A Chromatic Orb doesn't have to leap to its caster

**Assumption:** When the orb's dice let it leap, and no creature but the caster is
within 30 feet of the last target without Total Cover from it, the spell ends
with the damage it dealt. The caster can still choose itself. A creature that
this casting already targeted doesn't count.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md:979`, "Chromatic Orb":
"the orb leaps to a different target of your choice within 30 feet of the
target." The text doesn't say what happens when nobody is there, or when only the
caster is. The target is the caster's choice, so the model doesn't make the
caster attack itself.

[Leap](packages/battle-runtime/src/battle-reducer/spells-resolve-chained.ts) ·
[Rule](packages/battle-runtime/battle-runtime-chained-spell-attack.qnt).

## A180: A ray aimed at a familiar that is gone is lost

**Assumption:** The caster of Scorching Ray or Eldritch Blast names the target of
every ray or beam before the first attack roll. When an earlier one drops a
familiar to 0 Hit Points, it disappears, and the later ones aimed at it are lost
without a roll. The same goes for any creature that disappears at 0 Hit Points,
such as the steed of Find Steed or the insect of Giant Insect. A creature that
stays where it is at 0 Hit Points can still be hit by the later ones.

Ice Knife's shard still explodes where such a target was. The creatures within 5
feet of that place make the save, and the target that is gone doesn't.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md:4720`, "Scorching Ray":
"You can hurl them at one target within range or at several." "Eldritch Blast"
says the same of its beams. Neither says whether the targets are chosen together
or one after another. "Find Familiar": "When the familiar drops to 0 Hit Points,
it disappears." "Ice Knife" (`spells.md:3268`): "Hit or miss, the shard then
explodes. The target and each creature within 5 feet of it must succeed on a
Dexterity saving throw". It doesn't say what happens when the hit makes the target
disappear.

[Rays](packages/battle-runtime/src/battle-reducer/spells-resolve-attack-sequence.ts) ·
[Burst](packages/battle-runtime/src/battle-reducer/spell-area-origin.ts).

## A181: A creature made to move goes as far as the table says it can, or stays where it is

**Assumption:** Command, Dissonant Whispers, Fear and Turn Undead (A96, A116) make
a creature move, and the table supplies the route. A creature with less room
than its movement moves as far as it can. For Command's Flee, which would
otherwise use all of the creature's movement, the table says that the route
can go no farther. When the creature has nowhere to go, the table says so
instead of giving a route, and the creature stays where it is:

- Command's Flee and Turn Undead end its turn, as they do after a move.
- Fear takes no Dash action, and the turn is the creature's own (A116).
- Dissonant Whispers still uses its Reaction, as for a creature whose Speed is 0.
- Command's Approach is over, and the creature's turn goes on. That covers a
  creature that already stands within 5 feet of the caster: its turn ends only
  when it moves there.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Command": "Approach.
The target moves toward you by the shortest and most direct route, ending its
turn if it moves within 5 feet of you" and "Flee. The target spends its turn
moving away from you by the fastest available means"; "Dissonant Whispers": the
target "must immediately use its Reaction, if available, to move as far away
from you as it can". The rules don't say what a creature does that can't move
away or needn't come closer. The model asks no more of it than the text does: a
creature that didn't move within 5 feet doesn't meet Approach's condition for
ending the turn, and one that spends its turn fleeing has nothing else to do
with it. Dissonant Whispers takes the Reaction for the attempt.

[Command, Fear and Turn Undead](packages/battle-runtime/src/battle-reducer/compelled-behavior-procedures.ts) ·
[Dissonant Whispers](packages/battle-runtime/src/battle-reducer/spells-resolve-save-gates.ts).

## A182: A Wild Shape form's readied attack can't be released once the form has ended

**Assumption:** A Druid who readies an attack of its Wild Shape form can release
that attack only while it is in the form. If the form ends first, the trigger
offers no release, not even the Druid's own Unarmed Strike in place of the
form's. The Reaction stays unspent, and the battle goes on.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md:1203`, "Ready":
"you choose the action you will take in response to that trigger".
`.references/srd-5.2.1/classes.md:3580`, "Wild Shape": "Your game statistics are
replaced by the Beast's stat block". A Beast's Bite goes with the form. The text
doesn't say whether a readied Unarmed Strike becomes the Druid's own. Battle
readies one attack with its own bonus and damage, so the model holds that one.

[Ready](packages/battle-runtime/src/battle-reducer/ready.ts) ·
[Checkpoint](packages/battle-runtime/src/battle-reducer/battle-codecs.ts).

## A183: The table can end a battle while spells and features still last

**Assumption:** A battle ends whenever the table says so and no question is
open. The battle stops counting what still runs in it: spells with and without
Concentration, Rage, potions, a readied spell, a grapple, a Wild Shape form.
Each is listed by name, with whom it was on, whose it was and how long it had
left, and the table decides how long it goes on. None of it enters the next
battle. What an action does until somebody's next turn, such as Dodge, Help or a
readied attack, isn't listed.

The same holds for one combatant who leaves a battle that goes on. What ran on
it is listed, and so is what it gave to others or held on them, which the battle
stops counting too.

- Hit Points above a maximum that Aid no longer raises are cut to it, and the cut
  is named. At or below it nothing is taken, though Aid's end in a battle takes
  its 5 back from a wounded creature as well: here Aid isn't over, and the table
  takes them back when it is. If a drain, such as a Specter's Life Drain, took all
  of the creature's own maximum, only Aid keeps it alive. It keeps a maximum of 1,
  and the cut says that it dies when Aid ends unless the maximum is restored first.
- The Character Sheet keeps a condition only if it has no set end and nothing but
  a rule outside the battle ends it. One with a time limit, such as 24 hours of
  Petrified or an hour of Poisoned, is only listed, however long it has left: the
  sheet has no clock to end it. So is one that also ends by damage, a repeated
  saving throw or an action, and so are Unconscious and Grappled.
- A creature that a monster smothered can breathe again. The Exhaustion levels
  that suffocating gave it end, and the list says how many.
- A character's ammunition left is named, because no sheet counts it. A thrown
  weapon stays the character's.
- Spent uses, spell slots and points stay spent. Slots of one level are alike in
  a battle, so a slot spent there is an ordinary one while any is left, and one
  created with Font of Magic only then. The count is the same either way, but a
  rest can give back an ordinary slot and never a created one.

**Rules basis / gap:** The rules have no end of a battle; effects end by their
own durations. `.references/srd-5.2.1/spells.md`, "Mage Armor", "Aid", "Death
Ward" and "Guardian of Faith": "8 hours". `.references/srd-5.2.1/classes.md`,
"Level 1: Rage": "The Rage lasts until the end of your next turn", "You can
maintain a Rage for up to 10 minutes". `.references/srd-5.2.1/rules-glossary.md`,
"Concentration": "If the effect's creator loses Concentration, the effect ends";
"Suffocation": "When a creature can breathe again, it removes all levels of
Exhaustion it gained from suffocating." `classes.md`, "Font of Magic": "Any
spell slot you create with this feature vanishes when you finish a Long Rest."
The model counts time only in a battle's turns, so it can't say when an effect
ends after the last one.

[What a creature keeps](packages/battle-runtime/src/battle-reducer/battle-departure.ts) ·
[What the table is told](packages/battle-runtime/src/battle-departure.ts) ·
[Settlement](packages/mcp/src/character-departure.ts).

## A184: Primal Knowledge's Strength check is answered with a total, and its rerolls keep the roll mode the roll shows

**Assumption:** While Rage is active, a battle check with Acrobatics,
Intimidation, Perception, Stealth or Survival that uses another ability lists
Strength beside it, with the roll mode the check has with Strength. The answer is
the check's total, as for any check, so it doesn't say which ability the roller
used. When the answer reports its d20 roll and a reroll, the reroll must keep the
roll mode of the check's own ability if the reported roll shows that mode, and
otherwise the roll mode of Strength if the reported roll shows that one. Armor
that gives Disadvantage on Dexterity (Stealth) checks doesn't reach the Strength
(Stealth) check. The question's roll modifiers are listed by skill, so a modifier
that names another ability, such as Pass without Trace's +10 to Dexterity
(Stealth) checks, is listed too; the host is told to leave it out of the Strength
check.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:284`, "Level 3: Primal
Knowledge": "whenever you make an ability check using one of the following
skills, you can make it as a Strength check even if it normally uses a different
ability". `.references/srd-5.2.1/classes.md:246`, "Rage": "You have Advantage on
Strength checks". `.references/srd-5.2.1/equipment.md:457`: "the wearer has
Disadvantage on Dexterity (Stealth) checks." The text doesn't say how the choice
is reported. The table rolls and adds the modifier, so the model takes the
choice from the roll it reports. It checks the roll mode only when a reroll is
reported, as for any other check. A Grapple target's Strength or Dexterity save
is also taken from its roll, but its roll mode is always checked.

[Offer](packages/battle-runtime/src/battle-reducer/ability-check-ability-substitution.ts) ·
[Admission](packages/battle-runtime/src/unit-feature-support.ts).

## A185: Countercharm is offered on the failed save itself, for a spell's first save, and rerolls it once

**Assumption:** Countercharm is offered as a reroll on the saving throw's own
outcome, after the table states the save failed and before the save's effect
applies. It is offered only on a spell's first save whose failure surely applies
Charmed or Frightened (a fixed failed-save condition, as for Charm Person or
Fear). These run in a battle and don't offer it yet: Hypnotic Pattern, Abjure
Foes, Turn Undead, and the repeated saves of Fear, Dominate Beast and
Compulsion. When the Bard is not the creature that failed, the Bard states that
the creature is within 30 feet, because the battle has no positions.

The whole save is rolled again: two d20s with Advantage, or one d20 when a
Disadvantage on the save cancels it. The new roll stands.

One save is rerolled this way at most once. The question lists every Bard who
could react, and one of them takes it or all decline together. When the new roll
fails too, a second Bard can't react to the same save, though the rules would
let them. The Bard takes one Reaction for one roll; a second Bard can still take
theirs for another creature in the same area. A Bard who declined and then spent
the Reaction on something else has still declined.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:914-916`, "Level 7:
Countercharm": "If you or a creature within 30 feet of you fails a saving throw
against an effect that applies the Charmed or Frightened condition, you can take
a Reaction to cause the save to be rerolled, and the new roll has Advantage."
`.references/srd-5.2.1/playing-the-game.md:409`: "If circumstances cause a roll
to have both Advantage and Disadvantage, the roll has neither of them, and you
roll one d20." `.references/srd-5.2.1/playing-the-game.md:413` lets a feature
that rerolls a d20 replace only one die of a roll with Advantage. Countercharm
says that "the save" is rerolled and that "the new roll has Advantage", so both
dice are rolled. The text doesn't say whether the Reaction opens its own window
or comes with the save, so the model offers it with the save's other rerolls
(Indomitable, Heroic Inspiration). The engine also has a Reaction window for a
failed save, which readied spells use; it doesn't name the conditions of the
save, and the offer isn't made there yet. Only the first save of a spell says in
its question which condition a failure surely applies, in the field that opens
the offer.

[Reroll](packages/battle-runtime/src/battle-reducer/failed-saving-throw-reaction-reroll.ts) ·
[Save conditions](packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts).

## A186: Sacred Weapon starts the Attack action and leaves all of its attacks

**Assumption:** A Paladin uses Sacred Weapon as the Attack action starts, before
its first attack. Using it spends the action, and every attack of that action is
still to make: one, or two with Extra Attack. Only attacks can follow. Grapple
and Shove are Unarmed Strikes, so they count as attacks of the action. Sacred
Weapon isn't offered once an attack of the action is made, and it isn't offered
again on the attacks it left. So a Paladin who takes Action Surge with an attack
still left isn't offered it for the second action until that attack is made. With
nobody in reach of the attack, they can't use it on that action.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:6045`, "Sacred Weapon":
"When you take the Attack action, you can expend one use of your Channel
Divinity to imbue one Melee weapon that you are holding with positive energy."
`.references/srd-5.2.1/rules-glossary.md:237`, "Attack [Action]": "When you take
the Attack action, you can make one attack roll with a weapon or an Unarmed
Strike." `.references/srd-5.2.1/classes.md:5688`, "Extra Attack": "You can attack
twice instead of once whenever you take the Attack action on your turn." The
feature makes no attack, so it can't use up one. The text doesn't say whether it
can be used between the attacks of one action. The model takes "when you take
the Attack action" as the moment the action starts.

[Start](packages/battle-runtime/src/battle-reducer/attack-action-opening.ts) ·
[Offer](packages/battle-runtime/src/battle-reducer/unit-feature-discovery.ts).

## A187: A character rights itself when it leaves a battle, unless a condition it keeps holds it

**Assumption:** A character who leaves a battle Prone, by `end_battle` or by
leaving a battle that goes on, gets up. Its sheet doesn't keep Prone, and the
answer names the character (`leftProne`), because the sheet has no turns in which
it could stand up. An effect or a grapple that A183 leaves to the table can still
hold its Speed at 0, such as 24 hours of Petrified: then the table lets it get up
once that ends. A character who comes back to the same battle comes back
standing.

Prone stays on the sheet only beside a condition that the sheet keeps and whose
Speed is 0: Paralyzed, Petrified or Restrained. No effect that a battle runs
today leaves one of these on a sheet, so only a sheet that had one before can
keep Prone. A character at 0 Hit Points or knocked out isn't named: its sheet
says so, and the next battle makes it Unconscious, and so Prone, again.
Exhaustion doesn't keep Prone, though at level 4 or 5 it can lower to 0 a Speed
that heavy armor already lowers.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md:1187`, "Prone":
"Your only movement options are to crawl or to spend an amount of movement equal
to half your Speed (round down) to right yourself and thereby end the condition.
If your Speed is 0, you can't right yourself." Paralyzed, Petrified and Restrained
each say "Your Speed is 0 and can't increase" (`rules-glossary.md:1129`, `1155`,
`1218`). `rules-glossary.md:1507`, "Unconscious": "When this condition ends, you
remain Prone." The rules don't say when a creature stands up after combat, so the
model takes the first moment it could.

[What holds it](packages/battle-runtime/src/battle-reducer/battle-departure.ts) ·
[What the table is told](packages/battle-runtime/src/battle-departure.ts) ·
[Handoff](packages/character-battle-runtime/src/index.ts).

## A188: Divine Spark asks for the effect and damage type before the roll, and doesn't check the Holy Symbol

**Assumption:** Divine Spark asks one question first: restore Hit Points, deal
Necrotic damage, or deal Radiant damage. Then it asks for the target, and then
for the roll. A Cleric with a Wisdom penalty deals at least 0 damage. Battle
doesn't check that the Cleric holds its Holy Symbol, as for Turn Undead; the
table rules on it.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:2221`, "Divine
Spark": "Roll 1d8 and add your Wisdom modifier. You either restore Hit Points to
the creature equal to that total or force the creature to make a Constitution
saving throw. On a failed save, the creature takes Necrotic or Radiant damage
(your choice) equal to that total." The text puts the roll before the choice
between healing and damage, and the damage type at the failed save. The model
asks for both before the roll, which departs from that order. Issue #1256 asks
for it for healing or damage, and the damage type is asked in the same question.
The target is fixed before the roll in either order, so the order
matters only to a Cleric who would heal or hurt the same creature depending on
the number. `.references/srd-5.2.1/playing-the-game.md:1156`: "it's possible to
deal 0 damage but not negative damage." Battle doesn't track a held Holy Symbol.

[Divine Spark](packages/battle-runtime/src/battle-reducer/restore-or-save-damage.ts).

## A191: Agonizing Blast adds nothing when the Charisma modifier is below 0

**Assumption:** Agonizing Blast adds the Warlock's Charisma modifier to the
cantrip's damage only when the modifier is 0 or more. A Warlock whose Charisma
modifier is below 0 deals the cantrip's ordinary damage. The bonus is a flat
number, so a Critical Hit doesn't double it, and each beam of Eldritch Blast
that hits adds it once. True Strike's damage is a weapon attack's, which doesn't
take the bonus yet, as with Potent Spellcasting (A91). Character creation offers
the invocation for True Strike and says so.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:9042`, "Agonizing
Blast": "You can add your Charisma modifier to that spell's damage rolls." The
word "can" makes the bonus the Warlock's choice, and no Warlock chooses to lower
its own damage. The model takes the bonus without a question when it helps and
leaves it out when it would hurt. `spells.md:5699`, "True Strike": "you make one
attack with the weapon used in the spell's casting." The rules don't say whether
that attack's damage rolls are "that spell's damage rolls".

[Cantrip damage bonus](packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/profile.ts).

## A193: Repelling Blast pushes at the hit, before the beam's damage

**Assumption:** A beam or a Chill Touch that hits offers Repelling Blast at the
hit, before its damage roll. The table says where the push leaves the creature
(A115), and the damage is dealt after it. A creature that something stops sooner
is pushed the feet it moved; a blocked push is one where it doesn't move.
Retaliation's reach sees the creature where the push left it. A Reaction with a
range, such as Hellish Rebuke, still uses the distance given before the push.
Chill Touch asks for no distance: the push starts 5 feet from the caster, the
reach of a creature that touches another. Eldritch Blast's beams are all aimed
before the first attack roll (A180). So the range of a later beam at a creature
an earlier beam pushed isn't measured again, and the cover the table gave for it
stays. Everything else about that beam goes by where the creature is now. The
earlier pushes are added to its distance for a Prone target, for the automatic
Critical Hit within 5 feet of a Paralyzed or Unconscious one, and to find whether
a later push ends a grapple. They are also added to the distance of each listed
enemy to find whether a later beam has Disadvantage for an enemy within 5 feet.

A hit with True Strike's weapon attack doesn't offer the push yet. Character
creation offers the invocation for True Strike and says so.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md:9207`, "Repelling
Blast": "When you hit a Large or smaller creature with that cantrip, you can
push the creature up to 10 feet straight away from you."
`.references/srd-5.2.1/spells.md:2057`, "Eldritch Blast": "You can direct the beams
at the same target or at different ones. Make a separate attack roll for each
beam." The hit and its damage happen together, and the text doesn't order the
push against the damage. A spell's attack offers no order of its uses against
its damage, as a weapon's does (A88), so the push comes first.
`.references/srd-5.2.1/rules-glossary.md:1193`, "Reach": "A creature has a
reach of 5 feet unless a rule says otherwise." `rules-glossary.md:842`
(Grappled): the condition ends "if the distance between the Grappled target and
the grappler exceeds the grapple's range." `rules-glossary.md:1189` (Prone): "An
attack roll against you has Advantage if the attacker is within 5 feet of you.
Otherwise, that attack roll has Disadvantage." `rules-glossary.md:1135`
(Paralyzed): "Any attack roll that hits you is a Critical Hit if the attacker is
within 5 feet of you." `playing-the-game.md:1084`: "you have Disadvantage on the
roll if you are within 5 feet of an enemy who can see you". The rules don't say
whether a hit with True Strike's weapon is a hit "with that cantrip".

[Repelling Blast](packages/battle-runtime/src/battle-reducer/cantrip-hit-push.ts).

## A190: What has begun goes on after its creature drops to 0 Hit Points

**Assumption:** A spell that is cast goes on after its caster drops to 0 Hit
Points or dies in the middle of it, by its own spell or by a Reaction. The rays
of Scorching Ray and the beams of Eldritch Blast that are left still strike the
targets named for them, and Chromatic Orb still leaps. The table names the
creature that the orb leaps to, as it does for a conscious caster, or says that
none is in range. Only Concentration ends: a spell that needs it, whose caster
dropped to a Reaction to the casting, does what it does at once, and its lasting
effect ends right away.

A weapon attack that has hit goes on in the same way. What the creature would
begin after that is lost: its next attack, the rest of a Multiattack, a Bonus
Action, and the extra attack of Cleave or Horde Breaker, unless that attack is
already rolled for. The creature's turn then ends as usual, and its Death Saving
Throws start on its next turn.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md:4720`, "Scorching Ray":
"You hurl three fiery rays. You can hurl them at one target within range or at
several. Make a ranged spell attack for each ray." `spells.md:2055` and `:2057`,
"Eldritch Blast": "You hurl a beam of crackling energy." "The spell creates two
beams at level 5". `spells.md:979`, "Chromatic Orb": "the orb leaps to a
different target of your choice within 30 feet of the target." The rays, the
beams and the orb are there once the spell is cast, and the action is taken.
`rules-glossary.md:927`, "Incapacitated": "You can't take any action, Bonus
Action, or Reaction." `:929`: "Your Concentration is broken." "Unconscious"
(`:1507` to `:1517`) adds Prone, a Speed of 0 and "You're unaware of your
surroundings", and says nothing of a spell that is cast either.

The other reading is that the rest of the spell is lost, because each ray is an
attack that the caster makes, and an Unconscious creature can neither attack nor
choose where the orb leaps. No rule says so. An attack roll of a spell isn't an
action of its own, and the orb's leap isn't optional, so somebody has to say
where it goes. That reading would also make the outcome depend on the order in
which the rays are rolled, though the spell is "Instantaneous": its "magic
appears only for a moment" (`spells.md:216`).

Cleave is different. With it "you can make a melee attack roll with the weapon
against a second creature" (`equipment.md:98`), and Horde Breaker's "another
attack with the same weapon" (`classes.md:6823`) is the same: each begins
another attack, and an Unconscious creature drops "whatever you're holding".

A Reaction readied for the casting comes "right after the trigger finishes"
(`rules-glossary.md:1206`), so the spell is cast by then too.

[Admission](packages/battle-runtime/src/battle-reducer/dispatcher.ts) ·
[Extra attacks](packages/battle-runtime/src/battle-reducer/attack-main.ts).

## A194: The movement question names each creature that could make an Opportunity Attack, and the table names the reaches the walk leaves

**Assumption:** The battle keeps no map, so the movement question names every
creature that could make an Opportunity Attack against the mover: it is another
creature, it has its Reaction, it can see the mover somewhere, it has a melee
attack, and the mover hasn't taken the Disengage action. It gives every reach
that these attacks have. The table lists in `provokedOpportunityAttacks` each of
these reaches that the walk leaves, with the distance right before the mover
leaves it. A walk can leave two reaches of one creature. The table leaves out a
creature that wouldn't attack the mover, such as its ally, because the battle
doesn't know the sides, and one from which the mover has Total Cover.

The list doesn't check the speed the walk uses, so it still names a creature for
a mover that provokes no Opportunity Attack when it flies (Flyby). The battle
checks that, and the sight the table states for the walk, when the walk is
answered, and then it offers nothing.

A report that names no attack is offered to the creature with each melee attack
whose reach the mover leaves there, and it chooses one or lets it pass. That
reach is the shortest one that covers the reported distance: a mover that steps
back from 5 feet is still within a reach of 10 feet, so it provokes no attack
with a Glaive. With two reports the creature chooses among the attacks of both.
A report for which none of them reach, or with Total Cover, is refused, and so
is the same reach reported twice. An attack that is "Melee or Ranged" is offered
only as a melee attack. A Stat Block's natural attacks count as weapons. A
report for a creature with no melee attack it can make is accepted and offers
nothing.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md:1121`,
"Opportunity Attacks": "You can make an Opportunity Attack when a creature that
you can see leaves your reach using its action, its Bonus Action, its Reaction,
or one of its speeds. To make the Opportunity Attack, take a Reaction to make one
melee attack with a weapon or an Unarmed Strike against the provoking creature."
`.references/srd-5.2.1/equipment.md:82`, "Reach": "A Reach weapon adds 5 feet to
your reach when you attack with it, as well as when determining your reach for
Opportunity Attacks with it." So each attack has its own reach.
`.references/srd-5.2.1/rules-glossary.md:750`, "Disengage": "your movement
doesn't provoke Opportunity Attacks for the rest of the current turn." The rules
don't say which of its melee attacks the creature uses, so it chooses. They don't
say whether a monster's natural attack, such as a Bite, is a weapon; the model
takes it as one.

[Question](packages/battle-runtime/src/battle-reducer/opportunity-attack-reactors.ts) ·
[Instructions](packages/mcp/src/battle-table-fact-instructions.ts).

## A196: Cover that the table doesn't name for an attacker is none

**Assumption:** When the table reports an attack and says nothing of cover on the
attacker's side, the battle takes it that nothing there hides the attacker from
the target. It asks no question for it. If the table says that the target can't
see the attacker, that word stands, and the battle draws no conclusion about
cover from its silence.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md:1033`, "Unseen
Attackers and Targets": "When a creature can't see you, you have Advantage on
attack rolls against it." The rule asks who sees whom and doesn't say who has to
state it. Most attacks have no cover on the attacker's side, so a question at
each of them would only slow the table. An attacker who stands behind something
that hides them has a reason to say so.

[Who sees whom at an attack](packages/battle-runtime/src/battle-reducer/attack-roll.ts).
