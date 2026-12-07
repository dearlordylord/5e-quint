# Modeling Assumptions

This document records choices required where the SRD is silent, ambiguous, or
does not define a boundary needed by the model. Each entry states the choice
and its SRD 5.2.1 basis or gap.

## A1: Spell invocation requires ability to act

**Assumption:** A spell invocation can spend its spell resource and start
Concentration only when the caster has Hit Points above 0 and can take the
required action.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Incapacitated [Condition]" says that an Incapacitated creature cannot take an
Action, Bonus Action, or Reaction, and "Concentration" says that Incapacitated
or Dead ends Concentration. `.references/srd-5.2.1/spells.md`,
"Casting Time" specifies whether the applicable spell requires a Magic Action,
Bonus Action, Reaction, or longer casting time.
`.references/srd-5.2.1/playing-the-game.md`, "Dropping to 0 Hit Points" and
"Falling Unconscious" establish
that reaching 0 Hit Points makes a creature Unconscious and subject to the
Death Saving Throw lifecycle.
The SRD does not state separately that a spell slot cannot be spent when the
caster cannot take the required action. The model applies that consequence to
slot expenditure and starting Concentration.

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
Speed, rounded down, is zero; the attempt is a no-op in that case.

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
active Beast form is not projected as durable character-sheet state.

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
proportionally among the pre-adjustment damage entries. Largest-remainder
allocation resolves integer remainders, ties preserve authored entry order,
and the allocated total is capped at total damage.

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
actions, Bonus Actions, spells, features, and unrelated reaction or Legendary
Action subjects are not part of that continuation.

**Rules basis / gap:** `.references/srd-5.2.1/monsters.md`,
"Multiattack" says that the listed attacks and additional abilities are part of
the Attack action. `.references/srd-5.2.1/rules-glossary.md`, "Attack [Action]"
allows movement between multiple attacks. Its "Prone" entry identifies
righting yourself by spending half your Speed as a movement option, so Standing
from Prone retains that permission when enough movement remains.
`.references/srd-5.2.1/playing-the-game.md`, "Dropping Prone," permits voluntarily
becoming Prone on the creature's turn without an action or any Speed expenditure;
the continuation preserves that permission between fully resolved attacks.
Meanwhile,
`.references/srd-5.2.1/playing-the-game.md`, "Bonus Actions" leaves the timing
of an available Bonus Action to the creature unless specified. The SRD does
not define a replay or interleaving protocol for a partially resolved named
Multiattack, so the continuation boundary is explicit model policy.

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

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`,
"Combining Spell Effects" says that effects of the same spell cast multiple
times do not combine, and that the most recent effect applies when the castings
are equally potent. `.references/srd-5.2.1/spells.md`,
"Enlarge/Reduce" defines the distinct Enlarge and Reduce creature projections
but does not specify how opposite-mode castings are compared or how their
active projections transition, so the target-exclusive replacement rule is an
explicit model choice for that gap.

## A50: Mixed-damage Frenzy is a Table Decision

**Assumption:** A Strength-based Stat Block attack with multiple damage types
still triggers Frenzy. When its authored base damage components contain more
than one distinct damage type, the table chooses the extra Frenzy dice's type
from exactly those distinct types. A single distinct type is automatic.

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
Resistance, and Vulnerability normally. With a +3 attack ability modifier and
Vulnerability to the weapon's damage type, the target takes 6 Graze damage.
Damage bonuses, extra dice, and attack riders do not increase the outgoing
Graze amount.

**Rules basis / gap:** `.references/srd-5.2.1/equipment.md`, "Graze," permits
increasing its damage only by increasing the ability modifier.
`.references/srd-5.2.1/playing-the-game.md`, "Order of Application," applies
Vulnerability after other damage adjustments and Resistance. The SRD does not
explicitly settle whether Graze's restriction also prevents that target-side
adjustment. This model applies the restriction to outgoing damage and permits
Vulnerability to double the damage taken by the target.

## A55: Different reroll sources may apply sequentially to the same die

**Assumption:** A die rerolled by one source may be rerolled again by a
different source, provided each source's triggering conditions, timing,
resource costs, and usage limits are satisfied. "Must use the new roll"
prevents choosing the previous result; it does not prevent another eligible
source from replacing the new result. This does not grant additional uses of
the same source.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Heroic Inspiration," permits rerolling any die immediately after rolling it
and requires using the new roll. `.references/srd-5.2.1/character-origins.md`,
"Halfling," uses the same requirement for Luck. Neither passage explicitly
addresses a subsequent reroll by a different source. The model permits that
sequence rather than imposing a shared one-reroll limit across sources.
`.references/srd-5.2.1/playing-the-game.md`, "Interactions with Rerolls,"
still limits each reroll with Advantage or Disadvantage to one chosen die,
not both.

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

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Your
Turn," lets a creature "interact with one object or feature of the environment
for free, during either your move or action," and requires the Utilize action
for a second object. `.references/srd-5.2.1/rules-glossary.md`, "Ready
[Action]," lets a creature choose "the action you will take in response to
that trigger, or ... to move up to your Speed," with the example "I'll pull
the lever that opens it." `.references/srd-5.2.1/rules-glossary.md`,
"Incapacitated," says "You can't take any action, Bonus Action, or Reaction,"
and `.references/srd-5.2.1/spells.md`, "Command," says that under Halt the
target "doesn't move and takes no action." The SRD doesn't say whether a
creature that can't act may still interact during its move, or whether a
Reaction, including readied movement, comes with a free interaction. The model
ties the free interaction to a turn the creature can act on, and lets a
readied interaction take only the action Ready held.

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
change before its trigger, so the Grapple or Shove that Ready holds carries
none. Any change still left at the end of the turn is also gone.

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

Equipping draws a carried weapon, or picks up one lying on the ground, into
one hand slot of the character's loadout: the main hand or the off hand. The
slot's own weapon prefers its loadout grip, using one hand if the other hand is occupied. Another weapon takes the
slot once the slot's weapon, if any, is out of hand; that weapon then leaves
the loadout, still carried or lying where it fell. In the main hand a
Two-Handed weapon takes a two-handed grip when both hands are free, otherwise
it is held in one hand. Any other weapon takes a one-handed grip. A65's grip
change can then change this holding grip; attacking with a Two-Handed weapon
still requires two hands. The hands the slot gives the
weapon must be empty. Unequipping either sheathes or stows a
held weapon, which Battle treats the same, or drops it. A dropped weapon lands
where the table places it, and stays on the ground for its owner to pick up
again. As with A60, whether the creature can reach a fallen weapon is the
table's call.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Attack
[Action]," Equipping and Unequipping Weapons, says "You can either equip or
unequip one weapon when you make an attack as part of this action. You do so
either before or after the attack." It also says "Equipping a weapon includes
drawing it from a sheath or picking it up. Unequipping a weapon includes
sheathing, stowing, or dropping it." "Unarmed Strike" calls an Unarmed Strike
"a melee attack" whose options include Grapple and Shove, and a Grapple is
"possible only if ... you have a hand free to grab it." "Ready [Action]" lets
the creature choose "the action you will take in response to that trigger" and
"take your Reaction right after the trigger finishes"; an Opportunity Attack is
"one melee attack" with the Reaction, not the Attack action. The SRD doesn't say
how long after the attack the change may wait, when a readied attack's change
after it is chosen, or where a dropped weapon lands. The change belongs to the
Attack action, so the model ends the window at the action's next attack, which
keeps each change to one attack, and asks the table where the weapon lands. A
readied attack's Reaction ends with the attack, so its change after the attack
is chosen with the release.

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
refused while righting itself stays available. The QNT owner is
`moveLevitatedTargetWithWitness` in `battle-runtime-levitate-creature.qnt`.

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
treats every such surcharge alike and leaves the spend at 10 feet. The QNT
owner is `battle-runtime-jump-movement.qnt`, which admits only that spend.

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
the floor: a Barkskin creature with AC 12 behind Half Cover has AC 19 against
that attack.

## A67: A d20 minimum applies to the d20 that stands

**Assumption:** A feature that lets a creature treat a low d20 as a higher
face, such as Reliable Talent, applies to whichever d20 stands once every
reroll is done: the original roll, the d20 Advantage or Disadvantage selects,
or a reroll's new d20. The creature decides once whether to use it on the
roll, and the decision holds for the d20 that stands. A reroll's total keeps
the modifiers of a total that counted the minimum.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Reliable Talent":
"Whenever you make an ability check that uses one of your skill or tool
proficiencies, you can treat a d20 roll of 9 or lower as a 10."
`.references/srd-5.2.1/playing-the-game.md`, "D20 Tests," adds modifiers to
the d20 before comparing the total, and "Interactions with Rerolls" and A55
let a reroll replace the d20. The SRD doesn't say whether the minimum applies
before or after a reroll. A rerolled d20 is still the d20 roll of the check,
so the model applies the minimum to the d20 that stands. The QNT owner is
`unit-feature-d20-test-die-minimum-core.qnt`.

## A68: Dice added to a failed D20 Test come after its rerolls

**Assumption:** A D20 Test's rerolls are decided before any die is added to
it. Once every reroll source has decided, a source that adds a die to a failed
test may add it to the roll that stands, in the order the roller chooses,
while the test still fails. Every added die counts before the test is judged,
so a cost that depends on the result (Tactical Mind's use of Second Wind)
follows the result with all the dice added.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Bardic
Inspiration": "when the creature fails a D20 Test, the creature can roll the
Bardic Inspiration die and add the number rolled to the d20". "Tactical Mind":
"When you fail an ability check, you can expend a use of your Second Wind ...
roll 1d10 and add the number rolled to the ability check ... If the check
still fails, this use of Second Wind isn't expended." Both answer a failure,
and a reroll replaces the d20 that an added die would add to, so the SRD
doesn't say what an added die does to a later reroll. The model takes the
rerolls first. The SRD also doesn't say whether Tactical Mind's "still fails"
reads the check before or after another added die; the model judges the check
once with every added die.

## A69: A bonus to a Death Saving Throw counts toward 10 after the d20's 1 or 20

**Assumption:** A Death Saving Throw rerolled with a bonus (Indomitable) adds
the bonus to the new d20, and the total succeeds at 10 or higher. A 1 or a 20
on the d20 decides first, whatever the bonus: a 1 is two failures and a 20
regains 1 Hit Point. A later reroll of that d20 by another source replaces only
the d20 and keeps the bonus, as a reroll keeps a save's other modifiers. A die
added to a failed Death Saving Throw (Bardic Inspiration, after its rerolls as
A68 sets) is a bonus the same way: it counts toward 10, and it can't change a 1
or a 20. So is a roll modifier effect that reaches saving throws (Bless's 1d4,
Bane's minus 1d4), which the creature adds from the start and a reroll keeps.

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Death
Saving Throws": "Roll 1d20. If the roll is 10 or higher, you succeed" and "When
you roll a 1 on the d20 for a Death Saving Throw, you suffer two failures. If
you roll a 20 on the d20, you regain 1 Hit Point." `.references/srd-5.2.1/classes.md`,
"Indomitable": "If you fail a saving throw, you can reroll it with a bonus equal
to your Fighter level." The core rule adds nothing to the d20, so it doesn't
say whether "the roll" that must reach 10 includes a bonus; the model counts
the bonus, since the feature grants it to this saving throw. The 1 and the 20
are read from the d20 ("on the d20"), so a bonus doesn't change them. The SRD
doesn't say whether a reroll of the d20 by another source keeps a bonus
Indomitable added; the model keeps it, since the reroll replaces the die and
not the saving throw's modifiers. Bardic Inspiration adds "the number rolled to
the d20", which the model reads the same way as any bonus: it adds to the roll's
total, and the d20 still shows its face. `.references/srd-5.2.1/spells.md`,
"Bless": "the target adds 1d4 to the attack roll or save", and "Bane": "must
subtract 1d4 from the attack roll or save"; the model reads them the same way.

## A70: A die added to a missed attack roll or failed ability check answers the result as it stands

**Assumption:** A die added to an attack roll that misses (Bardic Inspiration,
after the roll's rerolls as A68 sets) is offered while the roll misses the
target's Armor Class as it stands, including after a Reaction raises that Armor
Class (Shield) or lowers the roll (Cutting Words) and so turns a hit into a
miss. The die adds to the roll's total and the d20 keeps its face, so the die
can't make a Critical Hit, and a 1 on the d20 still misses. In the same way, a
die added to an ability check that fails (Bardic Inspiration, Tactical Mind) is
offered while the check fails as it stands, including after Cutting Words
lowers a success into a failure, and the check is judged once more with the
die.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Bardic
Inspiration": "Once within the next hour when the creature fails a D20 Test,
the creature can roll the Bardic Inspiration die and add the number rolled to
the d20, potentially turning the failure into a success." `.references/srd-5.2.1/playing-the-game.md`,
"Rolling 20 or 1": a 20 on the d20 "hits regardless of any modifiers or the
target's AC. This is called a Critical Hit", and a 1 "misses regardless of any
modifiers or the target's AC". `.references/srd-5.2.1/spells.md`, "Shield":
"you gain a +5 bonus to AC, including against the triggering attack". The SRD
doesn't say when an attack roll has failed if a Reaction to the hit changes
the result; the model reads the failure from the result that stands, so the
attacker may answer the Reaction's miss with the die. Cutting Words on an
ability check ("subtract the number rolled from the creature's roll,
potentially turning the success into a failure") leaves the same gap, and the
model reads it the same way. It reads "add the number rolled to the d20" as A69
does: the number adds to the total, and the d20 still shows its face.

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

**Rules basis / gap:** `.references/srd-5.2.1/playing-the-game.md`, "Take
Turns": "Each participant in the battle takes a turn in Initiative order. When
everyone involved in the combat has had a turn, the round ends. Repeat this
step until the fighting stops." "Initiative Order": "The Initiative order
remains the same from round to round." `.references/srd-5.2.1/rules-glossary.md`,
"Object": "An object is a nonliving, distinct thing", and "Dead" describes a
dead creature returning to life. The SRD doesn't say whether a dead creature
is still a participant that takes turns, or who stops the fighting when
nobody is left alive.

## A75: Careful Spell's automatic success overrides a condition's automatic failure

**Assumption:** A creature that Careful Spell protects succeeds on its saving
throw against the spell even when a condition (Paralyzed, Petrified, Stunned or
Unconscious) would make it fail a Strength or Dexterity save automatically. The
save needs no roll: its outcome is a success.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Careful Spell": "A
chosen creature automatically succeeds on its saving throw against the spell".
`.references/srd-5.2.1/rules-glossary.md`, "Unconscious" (and "Paralyzed",
"Petrified", "Stunned"): "You automatically fail Strength and Dexterity saving
throws." `.references/srd-5.2.1/playing-the-game.md`, "Exceptions Supersede
General Rules": "When an exception and a general rule disagree, the exception
wins." The SRD doesn't say which of two automatic outcomes wins. The model
reads the condition as the general rule and Careful Spell, a class feature
aimed at the chosen creatures and this one spell, as its exception.

## A76: A size an ongoing feature sets comes before a spell's size change

**Assumption:** While an ongoing feature sets its creature's size, such as
the Goliath's Large Form, that size replaces the creature's own size. A
spell that makes the creature one size category larger or smaller, such as
Enlarge/Reduce, then changes that set size. So an enlarged Goliath in Large
Form is Huge, and a reduced one is Medium. When the feature ends, the spell's
change applies to the creature's own size again. The question whether the
creature's space is big enough asks about the size it would end up with.

**Rules basis / gap:** `.references/srd-5.2.1/character-origins.md`, Goliath,
"Large Form": "you can change your size to Large as a Bonus Action if you're in
a big enough space." `.references/srd-5.2.1/spells.md`, "Enlarge/Reduce":
"The target's size increases by one category—from Medium to Large, for
example", and "The target's size decreases by one category—from Medium to
Small, for example." Large Form names a size; Enlarge/Reduce changes the size
the target has. The SRD doesn't say which applies first when both are active.
Reading the spell as a change to whatever size the creature has keeps both
effects: applying Large Form last would cancel the spell. The runtime owner is
`combatantSizeWithSizeSetting` in `druid-wild-shape.ts`, which both the size
the table is asked about and the size applied come from, and the QNT owner is
`ongoing-feature-size-change-core.qnt:effectiveSize`.

## A77: A Wild Shape form ends a species trait's ongoing feature

**Assumption:** When a creature takes a Wild Shape form, an ongoing feature
that one of its species traits started, such as the Goliath's Large Form, ends
with all of its effects: its size, Speed bonus and Advantage. The trait can't
be started while the creature is in a form. An ongoing feature that a class
feature started, such as Rage, is unaffected.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, Wild Shape, "Game
Statistics": "Your game statistics are replaced by the Beast's stat block, but
you retain your creature type; Hit Points; Hit Point Dice; Intelligence,
Wisdom, and Charisma scores; class features; languages; and feats." Species
traits aren't on that list, so the form doesn't have them. The SRD doesn't say
what happens to a trait's effect that is already running when the form is
taken. Reading it as ended, rather than paused, means the effect doesn't come
back when the form ends, since the creature no longer had the trait while the
effect would have run. The runtime owner is `ongoingFeatureSetAsideByWildShape`
in `creature-state-queries.ts`, read through the ongoing feature profile's
`wildShapeRetention`.

## A78: A feature die on any ability check or saving throw is asked with the other added dice

**Assumption:** A feature that adds its die to an ability check or a saving
throw after the roll is seen (Dark One's Own Luck) is offered on any such
roll, one that succeeds too, while the roller has a use left. It is asked
once the roll's rerolls are decided, alongside the dice added to a failed
D20 Test (A68), in the order the roller chooses, and it is asked again on the
roll another die leaves until the roller adds it or declines that roll. A
Death Saving Throw is a saving throw, so the die is offered on a rolled one
and counts toward 10 as A69 sets. The use is spent when the die is added,
whether or not the test then succeeds.

**Rules basis / gap:** `.references/srd-5.2.1/classes.md`, "Dark One's Own
Luck": "When you make an ability check or a saving throw, you can use this
feature to add 1d10 to your roll. You can do so after seeing the roll but
before any of the roll's effects occur." and "you can use it no more than
once per roll". The feature isn't limited to a failed roll. The SRD doesn't
say whether the roller may wait to see rerolls or other added dice before
using it; the model asks once the rerolls are decided, with the other added
dice. Unlike Tactical Mind, the feature says nothing about a use that fails,
so the use is spent either way.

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

## A80: Exhaustion leaves Passive Perception, and a battle keeps the level it starts with

**Assumption:** Exhaustion's penalty applies to the D20 Test roll, so it is a
term on every attack roll, saving throw and ability check, Death Saving
Throws among them, but not on Passive Perception, which is a score and not a
roll. A creature keeps the Exhaustion level it starts the battle with, since
no battle procedure gives or removes a level. A Character Sheet at level 6 is
refused at the battle handoff, since its death of Exhaustion has no lifecycle
state for the battle to start from.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Exhaustion [Condition]": "When you make a D20 Test, the roll is reduced by 2
times your Exhaustion level." "You die if your Exhaustion level is 6."
"Passive Perception": "A creature's Passive Perception equals 10 plus the
creature's Wisdom (Perception) check bonus. If the creature has Advantage on
such checks, increase the score by 5." The SRD says what Advantage does to
the score but not whether a penalty to the roll changes it, and doesn't say
how a creature dead of Exhaustion enters a battle.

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

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`, "Immunity":
"If you have Immunity to a damage type or a condition, it doesn't affect you in
any way." The SRD doesn't say whether gaining Immunity ends a condition the
creature already has. "Condition" says that "various rules define how to end a
condition", and Immunity isn't one of them, so the model keeps the condition
and only stops it affecting the creature.

## A84: Cutting Words can target the Bard's own successful ability check

The Bard can spend the Reaction on their own successful ability check when
they can see themselves. A blinded Bard cannot. An observer using Cutting
Words still needs to see the roller within 60 feet.

The feature describes distracting and confusing “others”, then gives its
trigger as “a creature that you can see within 60 feet of yourself”. We use
the trigger to determine who qualifies. The Bard is a creature within that
distance of themselves. [SRD 5.2.1, Cutting Words](.references/srd-5.2.1/classes.md#level-3-cutting-words)

## A85: A Concentration spell whose effects have all ended ends the caster's Concentration

**Assumption:** When every effect of a spell that requires Concentration has
ended on every creature, for example when each target of Sleep, Hypnotic
Pattern or Hideous Laughter has been woken, shaken or has saved, the caster's
Concentration on that spell ends too.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Concentration", lists what breaks Concentration (another Concentration effect,
damage, Incapacitated or Dead) and says the creator "can end Concentration at
any time", but doesn't say what happens to Concentration on a spell that no
longer affects anything. The model ends it, since nothing is left for the
caster to concentrate on.

## A86: Mixed damage after a failed Deflect Attacks redirect save is a Table Decision

**Assumption:** When the original hit dealt multiple damage types and the
redirect target fails its saving throw, the table chooses the redirected
damage type from the original hit's distinct, positive damage components.
A hit that dealt a single type uses that type automatically.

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

**Assumption:** When two or more Triggered Uses are offered at one Outcome
Point of an attack (for example Remarkable Athlete, Stunning Strike and
Punch and Grab at a Critical Hit), the player or GM whose creature's turn it is orders them, also when
the attack is made on that turn by another creature, such as an Opportunity
Attack. Each use's owner then decides whether to take it only when its turn
in that order comes, after the uses before it have been resolved in full,
and knowing their results. The uses offered are the ones whose triggers fired
at the point; a use's body acts on the battle as the uses before it left it.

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
creature it attacks is chosen when its turn comes. Slow, whose trigger needs
the damage dealt, comes after the whole set.

**Rules basis / gap:** `.references/srd-5.2.1/rules-glossary.md`,
"Simultaneous Effects": "If two or more things happen at the same time on a
turn, the person at the game table—player or GM—whose turn it is decides the
order in which those things happen." The rule doesn't say whether the owners
of optional uses commit to them before the order is played out or as each
comes up. The model asks each when its turn comes, so a player chooses with
what they know at that moment. The hit's effects ("If you hit a creature
... you can push the creature") and the attack's damage both happen when the
attack hits, and the rule doesn't say whether the damage is among the things
ordered. The model orders it with them, and adds Brutal Strike's extra die
("the target takes an extra 1d10 damage of the same type dealt by the
weapon", `.references/srd-5.2.1/classes.md`, "Level 9: Brutal Strike") to the
damage roll rather than ordering it apart. Sneak Attack ("you can deal an extra
1d6 damage to one creature you hit", `.references/srd-5.2.1/classes.md`,
"Level 1: Sneak Attack") and Savage Attacker ("you can roll the weapon's damage
dice twice and use either roll against the target", `.references/srd-5.2.1/feats.md`,
"Savage Attacker") change the damage roll itself, so the model takes them as
part of the damage too, each a choice its owner makes when the damage's turn
comes. Divine Smite is cast with a "Bonus Action, which you take immediately
after hitting a target" and "The target takes an extra 2d8 Radiant damage from
the attack" (`.references/srd-5.2.1/spells.md`, "Divine Smite"; Searing Smite
and Shining Smite alike): its damage is the attack's, so the model casts it
with the damage like the other uses that join it. Ensnaring Strike is cast with
a "Bonus Action, which you take immediately after hitting a creature with a
weapon", and "As you hit the target, grasping vines appear on it, and it makes
a Strength saving throw" (`.references/srd-5.2.1/spells.md`, "Ensnaring
Strike"): it adds no damage and acts on the creature hit, so the model orders
it with the hit's effects. The turn has one Bonus Action, so a second spell
cast with it can't be cast at the same hit. Cleave ("If you hit a creature
with a melee attack roll using this weapon, you can make a melee attack roll
with the weapon against a second creature", `.references/srd-5.2.1/equipment.md`,
"Cleave") and Horde Breaker ("when you make an attack with a weapon, you can
make another attack with the same weapon against a different creature",
`.references/srd-5.2.1/classes.md`, "Horde Breaker") give another attack,
Cleave when the first attack hits and Horde Breaker when it is made, and
neither says where that attack falls among the hit's other effects, so it is
ordered with them. Simultaneous Effects would also let the table put it
before the damage; the model doesn't. The first attack's damage is dealt
before another attack is made, so an order putting the extra attack before the
damage is refused. The rules don't say what becomes
of a use ordered after the damage when the damage kills its target or owner.
A dead creature "has no Hit Points" (`.references/srd-5.2.1/rules-glossary.md`,
"Dead"), and a dead owner can't choose, so the model skips the use rather than
offering a choice that acts on a corpse.

## A89: Punch and Grab out of reach after an earlier use's move is spent without a grapple

**Assumption:** When a use ordered before Punch and Grab at a hit (A88) moves
or pushes the attacker or the target, and the table's fresh facts no longer
put the target within the grappler's reach, the Grapple option can't grapple:
no saving throw is made and the target isn't Grappled, but the once-per-turn
benefit is spent, since the attacker chose to use it.

**Rules basis / gap:** `.references/srd-5.2.1/feats.md`, Punch and Grab: "you
can use both the Damage and the Grapple option. You can use this benefit only
once per turn." `.references/srd-5.2.1/rules-glossary.md`, Unarmed Strike: a
melee attack that grapples "a target within 5 feet of you"; Grappling: the
condition "also ends if the distance between the Grappled target and the
grappler exceeds the grapple's range". The rules don't say whether a Grapple
option whose target is already out of reach is used up, or grapples and ends
at once. The model spends the benefit when its owner chooses it, so a choice
that turns out to have no target within reach is still the turn's one use.

## A90: A Reaction to a step of a hit's order comes right after that step

**Assumption:** When something that happens at a weapon attack's hit triggers
a Reaction, the Reaction is offered as soon as that thing has happened, before
the next thing in the hit's order (A88). The damage is one such step: a
Reaction to it (for example Hellish Rebuke) comes before the uses the order put
after the damage and before Slow. A use is another: a creature failing the
saving throw of Stunning Strike, Topple, Open Hand Technique or Punch and
Grab's grapple is the trigger of a Reaction readied for a failed save, which
comes before the next thing in the order, the damage too when the use was
ordered before it. Casting a spell at the hit (A88) is the trigger of Counterspell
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
