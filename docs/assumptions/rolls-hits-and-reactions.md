# Rolls, Hits, and Reactions

Part of [Modeling Assumptions](../../ASSUMPTIONS.md). Records rules choices where SRD 5.2.1 is silent or ambiguous.

### D20 Tests, Rerolls, Added Dice, and Saving Throws

## A55: Different reroll sources may apply sequentially to the same die

**Assumption:** Different eligible sources may reroll the same die sequentially.
"Must use the new roll" bars reverting to the previous result, not replacing it
with another eligible source. Each source retains its own usage limits.

**Rules basis / gap:** `rules-glossary.md`, "Heroic Inspiration" and
`character-origins.md`, "Halfling" (Halfling Luck) both require using the new
roll without addressing a later reroll from another source.

## A67: A d20 minimum applies to the d20 that stands

**Assumption:** Choose a d20 minimum once per check; it applies to the selected
d20 that stands after all rerolls.

**Rules basis / gap:** `classes.md`, "Level 7: Reliable Talent" lets a roll of 9
or lower count as 10 without ordering the minimum against rerolls; applying it
to the final standing die resolves the sequence.

## A68: Dice added to a failed D20 Test come after its rerolls

**Assumption:** Resolve all rerolls before offering added dice on a failed D20
Test. The roller chooses the order among eligible added dice, and
result-dependent refunds evaluate the final total after all added dice.

**Rules basis / gap:** `classes.md`, "Level 1: Bardic Inspiration" and "Level 2:
Tactical Mind" answer a failed D20 Test (with Tactical Mind refunding Second
Wind if the check still fails) without ordering them against rerolls or each
other.

## A69: A bonus to a Death Saving Throw counts toward 10 after the d20's 1 or 20

**Assumption:** Bonuses apply toward a Death Saving Throw's 10+ success
threshold, but a natural 1 or 20 on the d20 decides first. A later reroll
replaces only the d20 and keeps existing bonuses. A natural 20 rolled by a
creature that cannot regain Hit Points (such as under Chill Touch or a Bone
Devil's Infernal Sting) counts as one success instead of restoring 1 Hit Point.

**Rules basis / gap:** `playing-the-game.md`, "Death Saving Throws" sets 10+ for
success while separating natural 1 and 20 outcomes, and `classes.md`, "Level 9:
Indomitable" adds a Fighter-level bonus. The SRD does not specify bonus entry,
bonus retention across rerolls, or blocked-healing natural 20s (a 20 still meets
10+).

## A70: A die added to a missed attack roll or failed ability check answers the result as it stands

**Assumption:** Failure for an added-die offer is evaluated after Reactions: a
Reaction such as Shield or Cutting Words that turns a success into a failure
opens the eligible added-die offer for the roller.

**Rules basis / gap:** `classes.md`, "Level 1: Bardic Inspiration" triggers on
failure, while `spells.md`, "Shield" and `classes.md`, "Level 3: Cutting Words"
can retroactively flip a result to failure; the SRD does not locate the
added-die offer relative to that changed outcome.

## A75: Careful Spell's automatic success overrides a condition's automatic failure

**Assumption:** Careful Spell's automatic saving throw success overrides
automatic failure from conditions (Paralyzed, Petrified, Stunned, Unconscious)
and from spell-specific clauses such as Blight against Plants. Sculpt Spells
follows the same precedence (A164).

**Rules basis / gap:** `classes.md`, "Careful Spell" grants automatic success
while `rules-glossary.md` ("Paralyzed", "Petrified", "Stunned", "Unconscious")
and `spells.md`, "Blight" impose automatic failure. The SRD does not order
competing automatic outcomes; the casting's specific protection takes
precedence.

## A78: A feature die on any ability check or saving throw is asked with the other added dice

**Assumption:** A feature die usable after seeing a roll (such as Dark One's Own
Luck) is offered after rerolls alongside other added dice (A68). Applying
another added die updates the roll, allowing an unused source to decide again.

**Rules basis / gap:** `classes.md`, "Level 6: Dark One's Own Luck" allows use
after seeing the roll and before effects occur (once per roll) without ordering
it against rerolls or other added dice.

## A84: Cutting Words can target the Bard's own successful ability check

**Assumption:** Cutting Words may target the Bard's own successful Ability
Check.

**Rules basis / gap:** `classes.md`, "Level 3: Cutting Words" refers to
distracting "others" in prose but defines its trigger as "a creature that you
can see within 60 feet of yourself"; eligibility follows the trigger text.

## A136: Magic Resistance reaches the saves an effect a rule calls magical asks for

**Assumption:** Magic Resistance grants Advantage on saving throws forced by
magical effects:

- initial and repeated saves of spells;
- saves of magic items;
- saves of features labeled magical by a rule (such as Dragonborn's Breath
  Weapon) or taken as a Magic action (matching the set blocked by Antimagic
  Field).

It does not apply to Stunning Strike, Open Hand Technique, Cunning Strike (or
its later poison saves), Deflect Attacks, Topple, Grapple, Shove, or
Concentration saving throws (even when a spell dealt the damage).

**Rules basis / gap:** `monsters-A-Z.md` (e.g., "Archmage") and
`rules-glossary.md`, "Magical Effect" define magical effects without labeling
the Magic action or stating what a Concentration save (`rules-glossary.md`,
"Concentration") is against. Damage causes Concentration saves regardless of
source, and treating Magic-action features as magical aligns Magic Resistance
with Antimagic Field.

## A141: A creature chooses to succeed on a failed saving throw after every other decision on it

**Assumption:** Legendary Resistance is offered after all rerolls and added dice
resolve, on the outcome they leave (A68). Every failed saving throw offers it,
including automatic failures without a roll (such as a Stunned creature's
Dexterity save). Uses start full at battle start. The table declares once at
battle entry whether the creature is in its lair, fixing Legendary Resistance
and Legendary Action counts for the entire battle.

**Rules basis / gap:** `monsters-A-Z.md` (e.g., "Lich") and `rules-glossary.md`,
"Stunned" leave timing against rerolls/added dice, prior daily expenditure, and
mid-battle lair changes unspecified. A save reversible by rerolls or added dice
has not yet failed, and an automatic failure is still a failed save.

## A153: Greater Magic Resistance decides saves against magic and the attack rolls of spells

**Assumption:** A creature with Greater Magic Resistance (Rakshasa)
automatically succeeds without rolling on saving throws against spells and other
magical effects (per A136):

- it overrides condition-imposed automatic failures (such as Paralyzed);
- it may still voluntarily choose to fail;
- Sanctuary's attack-gate saving throw is covered;
- nonmagical saves, Grapple/Shove saves, and Concentration saves roll normally.

Attack rolls called for by a spell itself automatically miss it, including on a
natural 20. Weapon attacks made or augmented by a spell (True Strike, Divine
Smite) remain weapon attacks and hit normally. Effects that turn a miss into a
hit still apply. Non-combat clauses (observation, mind reading, creature type,
alignment) are left to the table.

**Rules basis / gap:** `monsters-A-Z.md`, "Rakshasa" does not order its
automatic outcomes against condition auto-failures or natural-20 hits
(`playing-the-game.md`, "Rolling 20 or 1", "Saving Throws").
`playing-the-game.md`, "Exceptions Supersede General Rules" puts the specific
trait above general rules while keeping voluntary failure intact.

## A164: Sculpt Spells counts the level a spell is cast at, and which saves offer its choice

**Assumption:** Sculpt Spells protects up to 1 plus the level the spell is cast
at (including upcasting); the caster may choose none. Protected creatures
auto-succeed without rolling (overriding condition auto-failures per A75) and
take no damage where success halves it; overlap with Careful Spell protects
once. Creatures in an Antimagic Field cannot be chosen. A protected creature may
still voluntarily choose to fail, as under A153, and then takes the effect of a
failed save.

Only creatures the caster can see under A106 with the caster's own senses (such
as Darkvision) may be chosen: creatures unseen in any placement (such as
Invisible) are excluded before placement, table `spellTarget` sight facts with
the Evoker as caster can also exclude them (and the question flags creatures
only those facts settle), and if nobody qualifies (Blinded Evoker or unseen
single target) no question is asked. Sight is checked once at cast or release,
not on later saves. Careful Spell requires no sight.

When Sculpt Spells asks:

- Area Evocation spells with on-cast saves (Burning Hands, Fireball, Faerie
  Fire, Gust of Wind) ask before the save; picking a creature the save outcome
  later excludes wastes that pick without re-asking. Careful Spell and
  Heightened Spell behave the same, keeping Sorcery Points spent (Heightened
  Spell still gives Disadvantage on later Grease/Gust of Wind saves).
- Single-target Evocation spells (such as Sacred Flame) ask after targeting only
  if targeting another creature (not self).
- Gust of Wind retains Sculpt Spells protection for affected creatures on later
  end-of-turn Line saves, even after redirecting; unaffected creatures remain
  unprotected. Careful Spell covers only the initial save ("its saving throw"
  vs. "their saving throws").
- Readied Evocation spells ask when released with the Reaction.
- Evocation spells stored in a Glyph of Warding never ask (no targets at cast,
  no caster at trigger).

**Rules basis / gap:** `classes.md`, "Sculpt Spells", `spells.md`, "Using a
Higher-Level Spell Slot" and "Glyph of Warding", and `rules-glossary.md`,
"Ready" leave upcast level counting, sight timing, overlap with Careful Spell,
and Readied/stored spell timing under-specified. Upcasting sets the spell's
level for that casting, and Readied spells release when the Reaction fires.

**Implementation limit:** An area spell's opening question at cast or release
does not evaluate Blindsight or Truesight and may omit a creature visible only
via those senses (or skip asking); the cast itself evaluates them and accepts
the choice even after the save unless that creature's rolled save was already
submitted. Sculpt Spells does not yet offer choices for Wall of Fire, Wind Wall,
or Moonbeam (initial or later saves), Hellish Rebuke (Reaction), or Searing
Smite.

## A184: Primal Knowledge's Strength check is answered with a total, and its rerolls keep the roll mode the roll shows

**Assumption:** While Rage is active, battle checks with Acrobatics,
Intimidation, Perception, Stealth, or Survival that normally use another ability
list Strength alongside it with Strength's roll mode. Because the table answers
with a total rather than naming the ability used, a reported d20 roll and reroll
must keep the check's default ability roll mode if the reported roll matches
that mode, or Strength's roll mode if the reported roll matches Strength's.
Armor giving Disadvantage on Dexterity (Stealth) does not affect Strength
(Stealth). Skill-keyed modifiers tied to another ability (such as Pass without
Trace's +10 to Dexterity (Stealth)) remain listed on the question, with the host
instructed to omit them from a Strength check.

**Rules basis / gap:** `classes.md`, "Level 3: Primal Knowledge" and "Rage", and
`equipment.md`, "Armor" (Stealth Disadvantage) do not state how ability
substitution is reported. Reading the choice from the reported roll matches
total-only check reporting (whereas Grapple Strength/Dexterity saves always
validate roll mode).

## A185: Countercharm is offered on the failed save itself, for a spell's first save, and rerolls it once

**Assumption:** Countercharm is offered as a reroll on the saving throw's own
failed outcome, after failure is stated and before effects apply. When a Bard
other than the failing creature reacts, the Bard confirms the 30-foot distance
(the battle tracks no positions). The entire save is rerolled with Advantage
(two d20s, or one d20 if Disadvantage cancels Advantage), and the new roll
stands. Each Bard's Reaction covers one roll (another Bard may still react for a
different creature in the same area); a Bard who declines remains declined even
after spending their Reaction elsewhere.

**Rules basis / gap:** `classes.md`, "Level 7: Countercharm" rerolls "the save"
with Advantage—rolling both dice rather than replacing one die
(`playing-the-game.md`, "Advantage/Disadvantage", "Rerolls")—and does not say
whether the Reaction opens its own window or joins the save's reroll step
(alongside Indomitable and Heroic Inspiration).

**Implementation limit:** Countercharm is currently offered only on a spell's
first save whose failure unconditionally applies Charmed or Frightened—not yet
on Hypnotic Pattern, Abjure Foes, Turn Undead, repeated saves of Fear, Dominate
Beast, or Compulsion, or the separate failed-save Reaction window used by
Readied spells. Each save offers Countercharm at most once (all eligible Bards
are listed together and one reacts or all decline), so a second Bard cannot
react if the reroll also fails even though RAW would allow it.

### Attack Outcome Points, Hit Order, and Reactions

## A43: Scalar reductions on mixed damage are allocated proportionally

**Assumption:** A scalar reduction applied to a mixed-damage roll is split
proportionally across the pre-adjustment damage entries using largest-remainder
allocation.

**Rules basis / gap:** `rules-glossary.md`, "Damage Types" and
`playing-the-game.md`, "Resistance and Vulnerability" ("Order of Application")
place adjustments before Resistance and Vulnerability without specifying how one
scalar splits across multiple types; largest-remainder gives a deterministic
split without changing SRD adjustment order.

## A44: Stat Block Multiattack dispatch is a named-attack continuation

**Assumption:** Selecting a Stat Block Multiattack keeps its named attack
dispatches open as the active Attack action. Until all dispatches are spent or
the turn ends, movement (including Standing from Prone), voluntary Dropping
Prone between completed attacks, and turn completion remain available. Triggered
Reactions (to hits, movement, or table-reported Readied triggers) resolve in
between while keeping remaining attacks open. Multiattacks allowing a choice
among named attacks ("using Slam or Rock Launch in any combination") choose each
attack when made, consuming one choice occurrence.

**Rules basis / gap:** `monsters.md`, "Multiattack", `rules-glossary.md`,
"Attack" and "Prone", and `playing-the-game.md`, "Dropping Prone" and
"Reactions" define between-attack movement and Reactions but supply no
interleaving protocol or choice timing for partially resolved Multiattacks.

**Implementation limit:** Unrelated actions, Bonus Actions, spells, features,
and Legendary Actions are disallowed while the Multiattack continuation is
open—an explicit model narrowing, not a general RAW prohibition on Bonus
Actions.

## A50: Mixed-damage Frenzy is a Table Decision

**Assumption:** A Strength-based Stat Block attack with multiple damage types
still triggers Frenzy. When its authored base damage has more than one distinct
type, the table chooses the extra Frenzy dice's type from those exact distinct
types.

**Rules basis / gap:** `classes.md`, "Level 3: Frenzy" matches the extra damage
type to the attack used without picking one when an attack deals multiple types;
a Table Decision preserves the same-type rule without an authored-order
tie-breaker.

## A54: Graze fixes outgoing damage; Vulnerability doubles damage taken

**Assumption:** Graze fixes the attacker's outgoing damage at the attack ability
modifier (minimum 0). The target then applies Immunity, Resistance, and
Vulnerability normally.

**Rules basis / gap:** `equipment.md`, "Graze" limits increasing its damage to
increasing the ability modifier, while `playing-the-game.md`, "Order of
Application" applies Vulnerability afterward. Applying the restriction to
outgoing damage lets target-side Vulnerability double damage taken.

## A86: Mixed damage after a failed Deflect Attacks redirect save is a Table Decision

**Assumption:** When a hit dealt multiple damage types and the Deflect Attacks
redirect target fails its saving throw, the table chooses the redirected damage
type from the original hit's distinct positive damage components.

**Rules basis / gap:** `classes.md`, "Level 3: Deflect Attacks" requires the
single redirected amount to match the attack's damage type without resolving
multi-type hits; a Table Decision avoids component-order tie-breaking.

## A87: Superior Hunter's Prey checks sight and distance when the first damage triggers it

**Assumption:** Sight and 30-foot distance for Superior Hunter's Prey are
checked once when the first damage triggers it. An accepted secondary target
survives a Reaction to that first damage without requalification, provided it is
still in play when the secondary damage applies.

**Rules basis / gap:** `classes.md`, "Level 11: Superior Hunter's Prey" and
`playing-the-game.md`, "Reactions" do not say whether a Reaction to the first
damage forces requalification of the secondary target.

## A88: The turn's creature orders the uses at an attack's Outcome Point, and each is decided when its turn comes

**Assumption:** The Outcome Point determines offered uses; the active turn's
creature orders simultaneous hit items, and each owner decides its use when its
turn arrives against current state.

- At a weapon hit, attack damage is an ordered item alongside hit uses (one
  offered non-damage use asks for order; zero asks for none). Uses before damage
  run before it is dealt; uses after damage are decided once it is dealt.
- Damage-roll modifiers—Brutal Strike, Sneak Attack, Colossus Slayer, Savage
  Attacker, and damage-adding on-hit Bonus Action spells (Divine Smite, Searing
  Smite, Shining Smite)—belong to the damage step rather than separate ordered
  items (offering only them asks for no order) and are decided when damage's
  turn arrives.
- Non-damage on-hit spells (Ensnaring Strike) are separate ordered items. At
  most one on-hit Bonus Action spell of either kind may be cast at a hit.
- Cleave and Horde Breaker extra attacks and Stat Block on-hit saves (A118)
  always follow damage, ordered with other post-damage uses (Cleave and Horde
  Breaker ask for relative order; follow-up targets are chosen when their turn
  comes). Slow runs after the entire set because it requires damage dealt.
- Any pending use or extra attack whose owner or target is dead when its turn
  comes is skipped (a dying creature at 0 Hit Points is still alive).
- Push after a use that moved a creature starts 5 feet from the attacker, the
  least distance between two creatures: the table states only the push. That
  decides whether the push ends a grapple.

**Rules basis / gap:** `rules-glossary.md`, "Simultaneous Effects" and "Dead",
`classes.md` (Brutal Strike, Sneak Attack, Colossus Slayer, Horde Breaker),
`feats.md`, "Savage Attacker", `equipment.md`, "Cleave", and `spells.md` (Smite
spells, Ensnaring Strike) leave commitment timing, whether attack damage joins
the order, follow-up attack placement, and dead-owner/target skipping
unspecified.

## A89: Punch and Grab out of reach after an earlier use's move is spent without a grapple

**Assumption:** If an earlier hit use moves or pushes the attacker or target,
request fresh table reach facts before resolving Punch and Grab. If the target
is out of reach when Punch and Grab is chosen, its once-per-turn benefit is
still spent without a saving throw or applying Grappled.

**Rules basis / gap:** `feats.md`, "Punch and Grab" and `rules-glossary.md`,
"Unarmed Strike" and "Grappling" do not state whether choosing Grapple against a
target already out of reach expends the once-per-turn benefit or grapples and
immediately ends.

## A90: A Reaction to a step of a hit's order comes right after that step

**Assumption:** A Reaction triggered by a step in a weapon hit's order (A88)
resolves immediately after that step, before the next ordered item.

- Damage Reactions (such as Hellish Rebuke) occur before post-damage uses and
  Slow.
- Failed-save Reactions triggered by a use (Stunning Strike, Topple, Open Hand
  Technique, Punch and Grab, or a Stat Block hit save per A118) occur right
  after that use—including before damage if ordered pre-damage.
- Cunning Strike occurs within the damage step immediately after damage, so a
  failed-save Reaction to it precedes a Reaction to the damage.
- On-hit spellcasting (A88) triggers Counterspell (before effect) and
  Readied-for-casting spells (once cast) at the spell's turn (damage's turn for
  smites). A countered spell wastes its Bonus Action, does not expend its slot,
  adds no smite damage (attack damage still resolves), and skips Ensnaring
  Strike's save. Because Ensnaring Strike's save occurs during casting, a
  failed-save Reaction follows its Readied-spell window.
- Remaining ordered uses resolve against post-Reaction state, skipping dead
  owners or targets (A88). The attack roll, hit/Critical Hit status, and
  damage-step offers remain fixed from when the roll was made; damage still
  applies in its turn even if a Reaction dropped the target to 0 Hit Points or
  killed it. Cleave and Horde Breaker keep their chosen post-damage places.
  Damage-Reaction timing also applies to Reaction attacks (such as Opportunity
  Attacks).

**Rules basis / gap:** `playing-the-game.md`, "Reactions", `spells.md`, "Hellish
Rebuke" and "Counterspell", `classes.md`, "Cunning Strike", and `equipment.md`,
"Slow" do not order Reactions against sibling simultaneous hit effects. Reading
"instant" as immediately after the triggering step preserves roll permanence and
Counterspell cancellation semantics.

**Implementation limit:** Failed-save Reaction windows at a hit use's step open
only for non-Reaction, non-follow-up attacks (not for Opportunity/Reaction
attacks, Cleave, or Horde Breaker). Horde Breaker's hit offers the on-hit spells
(A88) as any weapon hit does, while the Bonus Action and a slot are left, and
their casting opens its Counterspell and Readied-spell windows there. Cleave's
hit does not offer them yet.

## A102: Holy Aura's Blinding save happens whatever the hit's damage does to the spell

**Assumption:** When a Fiend or Undead hits a creature benefiting from Holy Aura
with a melee attack roll, the attacker makes its Constitution saving throw even
if the hit's damage ends the spell first (dropping the caster to 0 Hit Points or
breaking Concentration). The save joins the hit's order with attack damage
(A88), and ordering damage first does not prevent it. Any Blinded condition
already imposed lasts until the end of the attacker's next turn even if Holy
Aura ends.

**Rules basis / gap:** `spells.md`, "Holy Aura" triggers on the melee hit while
the aura is active without addressing spell termination from the hit's own
damage; tying the save to the hit prevents the attacker from using A88 to skip
the save by ordering damage first.

## A112: Fire Shield's damage comes once the attack is over, whatever the hit did

**Assumption:** When a creature within 5 feet hits a Fire Shield caster with a
melee attack roll, retaliatory damage resolves as a separate step after the
attack and all interruptions finish (after attack damage, hit effects, and—for
Opportunity Attacks—the interrupted movement). It applies even if the hit drops
the caster to 0 Hit Points or ends the spell, unless the attacker has died by
then. Multi-hit sequences or Cleave's second hit trigger it once per attack roll
in hit order. For melee spell attacks, distance is measured to the spell's
caster (so Spiritual Weapon burns its caster only if the caster is within 5 feet
of the target); when melee reach (>5 feet) does not settle proximity, the table
is asked.

**Rules basis / gap:** `spells.md`, "Fire Shield" and "Spiritual Weapon" trigger
on the hit (as in A102) without specifying intra-attack timing or distance
origin for remote spell forces. Resolving after the attack avoids nesting
Concentration saves, 0 Hit Points, or Reactions inside the triggering attack,
and Spiritual Weapon specifies that the caster makes the attack.

## A200: Fire Shield's damage is damage from the shielded creature

**Assumption:** The damage that Fire Shield deals to an attacker counts as
damage from the creature that the shield protects. An attacker that takes it can
answer with a Reaction to damage from a creature, such as Hellish Rebuke or
Retaliation, if the Reaction's other conditions hold.

That creature is also the spell's caster, because the spell's range is Self.
When the spell comes from a Ring of Spell Storing, the wearer counts as its
caster, whoever stored it.

**Rules basis / gap:** `spells.md`, "Hellish Rebuke", and `classes.md`,
"Retaliation", are triggered by "taking damage from a creature" and "damage from
a creature". `spells.md`, "Fire Shield", says that "the shield erupts with
flame" and that the attacker takes damage "from a warm shield", and doesn't say
whether that is damage from the creature. `spells.md`, "Range", and
`magic-items.md`, "Ring of Spell Storing", settle who the caster is.

## A202: Cleave's or Horde Breaker's attack that a ward makes its attacker lose is spent

**Assumption:** When Cleave's or Horde Breaker's attack targets a creature that Sanctuary wards and the attacker fails the save, the attacker turns the attack to another creature that the use could target, or loses it. A lost attack spends the use for the turn, as a made attack does, but it fires no ammunition and deals no damage.

**Rules basis / gap:** `spells.md`, "Sanctuary": "must succeed on a Wisdom saving throw or either choose a new target or lose the attack or spell." `equipment.md`, "Cleave": "You can make this extra attack only once per turn." `classes.md`, "Horde Breaker": "Once on each of your turns". Neither says whether an attack lost to the save was made. The model spends the use, as it spends the first attack of the Attack action that a ward makes the attacker lose: the attacker began the attack by choosing its target (`playing-the-game.md`, "Making an Attack"). A first attack lost to a ward doesn't offer Horde Breaker, which stays available for the next attack of the turn.

## A226: A readied attack that a ward stops can turn to another creature it reaches

**Assumption:** When a released readied attack targets a creature that Sanctuary wards and the attacker fails the save, the attacker can turn the attack to another creature that the readied attack reaches, or lose it. An Opportunity Attack has no other target: its trigger names it, so a failed save loses it. Either way the Reaction is spent. A Retaliation attack never meets the ward: it answers damage that the warded creature dealt, and dealing damage ends Sanctuary. The table gives the new target's facts (its distance, and what a Reaction to the damage needs) with the save, and a new target out of reach is a wrong answer. The save is made as the attack chooses its target, so once the attack is rolled it stays on its new target, even when a Reaction ends the ward that turned it.

**Rules basis / gap:** `spells.md`, "Sanctuary": "must succeed on a Wisdom saving throw or either choose a new target or lose the attack or spell." `rules-glossary.md`, "Ready": "you choose the action you will take in response to that trigger"; the readied Attack names no one creature. `rules-glossary.md`, "Opportunity Attacks": the attack is "against the provoking creature". `classes.md`, "Retaliation": "one melee attack against that creature". The rules don't say which creatures a readied attack can choose as a new target. The model offers each creature on the battlefield that the readied attack could be released on.

## A228: Cleave can follow the one melee attack of a Reaction

**Assumption:** This is a reading, not a printed rule. When an Opportunity Attack, a readied attack or Retaliation hits with a weapon whose Cleave the attacker can use, the attacker can make Cleave's extra attack, on any creature's turn. The Reaction pays for its one attack and the mastery property grants the extra one, so Cleave costs nothing more. Its use is the attacker's and counts for the turn in which it is made: an attacker that used Cleave on its own turn can use it again with a Reaction on the next creature's turn, but not with a Reaction in the same turn.

**Rules basis / gap:** `equipment.md`, "Cleave": "If you hit a creature with a melee attack roll using this weapon, you can make a melee attack roll with the weapon against a second creature within 5 feet of the first that is also within your reach." and "You can make this extra attack only once per turn." `rules-glossary.md`, "Opportunity Attacks": "To make the Opportunity Attack, take a Reaction to make one melee attack with a weapon or an Unarmed Strike against the provoking creature." `classes.md`, "Retaliation", says "one melee attack" too. "Cleave" doesn't say whether the hit can be a Reaction's. "Opportunity Attacks" doesn't say whether "one melee attack" keeps out an attack that its hit grants, nor whether "against the provoking creature" does. The model reads "one melee attack" as what the Reaction buys. "Cleave" asks only for a hit and has a limit of its own, "once per turn", where `classes.md`, "Horde Breaker", says "Once on each of your turns".

Two rulings read "one melee attack" more narrowly:

- A145 gives the Allosaurus no Bite after Claws on another creature's turn. Its Bite too is granted by a hit, but its text has no limit for each turn that would reach other creatures' turns, so the Reaction's one attack is the limit there. A table that finds the two alike can rule them alike.
- A133 gives no Cleave to a creature under Confusion that rolled 7–8. There "one melee attack" is all that the spell lets the creature do with its action, against a creature that it doesn't choose. A Reaction's text permits an attack and doesn't restrict the creature.

## A155: The table says which shots Wind Wall deflects, and a deflected shot rolls to hit and misses

**Assumption:** The table determines whether a target is behind Wind Wall and
whether the projectile is ordinary, naming the wall in target facts when both
hold; the runtime checks that the wall still stands and the attack is ranged.
The attacker still makes the attack roll (spending ammunition) and misses
automatically, even on a natural 20. Post-failure Bardic Inspiration may still
be rolled and spent without turning the miss into a hit, while a miss-to-hit
feature (such as Boon of Combat Prowess) still turns it into a hit (a Critical
Hit on a natural 20). Giant/siege boulders—and thrown weapons or magic
ammunition if the table excludes them—are not deflected. Spell attack rolls
launch no ordinary projectile and cannot name the wall, whereas spell-generated
weapon attacks (such as True Strike with a bow, A153) can.

Wind Wall harms creatures only when it appears (never on later entry or
turn-end), gains nothing from higher slots, leaves ground-path layout and
wind-stopped hazards (gases, gaseous creatures, Small or smaller flyers/objects)
to the table, and centers on the triggering creature when cast via Glyph of
Warding.

**Rules basis / gap:** `spells.md`, "Wind Wall" and "Glyph of Warding",
`rules-glossary.md`, "Critical Hit", `playing-the-game.md`, "Exceptions
Supersede General Rules", `classes.md`, "Bardic Inspiration", and `feats.md`,
"Boon of Combat Prowess" leave "ordinary projectile", roll execution, natural-20
precedence, and miss-overriding features unspecified (paralleling A153).

## A165: The damage type of an Empowered Strike is chosen when the attack is declared

**Assumption:** A Monk with Empowered Strikes chooses Force or the normal
damage type when declaring the attack, before the attack roll (discovery,
Retaliation, and Opportunity Attacks (A194) offer one attack per type;
Readied strikes lock the type when readied; misses still choose a type). On the
Monk's own turn this sacrifices no information, whereas a Readied strike cannot
adapt its type to an unknown target's defenses.

**Rules basis / gap:** `classes.md`, "Empowered Strikes" places the choice at
damage time ("Whenever you deal damage"); fixing it at declaration is stricter
than RAW for Readied strikes and matches Shillelagh and Pact of the Blade.

## A190: What has begun goes on after its creature drops to 0 Hit Points

**Assumption:** A spell that is cast goes on after its caster drops to 0 Hit Points or dies in the middle of it, by its own spell or by a Reaction. The rays of Scorching Ray and the beams of Eldritch Blast that are left still strike the targets named for them, and Chromatic Orb still leaps: the table names the creature that the orb leaps to, or says that none is in range. Only Concentration ends: a spell that needs it does what it does at once, and its lasting effect ends right away. A weapon attack that has hit goes on in the same way. What the creature would begin after that is lost: its next attack, the rest of a Multiattack, a Bonus Action, and the extra attack of Cleave or Horde Breaker, unless that attack is already rolled for. The turn then ends as usual, and Death Saving Throws start on the next one.

The same holds when a Reaction ends only what the act comes from, whether the creature drops or just loses its Concentration: the Bite of a Wild Shape form or of a Beast that Polymorph made (A221), a Monk's strike in one with the form's numbers (A198), an attack with Flame Blade, the next touch of Vampiric Touch, a later attack with Spiritual Weapon, and a ram with Flaming Sphere go on. So does a save that a creature has failed in a standing area, such as Moonbeam's or Sleet Storm's: it takes the damage, falls Prone or is pushed, but what lasts only while the area does, such as being Restrained by Web, is gone with the area. A Readied spell that its caster is already releasing goes on too. What the source would still give after that is lost, such as Haste's additional action, though an attack begun with that action still finishes. Concentration that a drop has broken stays broken, even if the spell then wakes its caster, as Vampiric Touch can.

A move is different. It has done nothing yet when an Opportunity Attack comes, so it goes on from what the attack leaves, also when a spell or a feature compels it. A creature that the attack drops, slows or knocks Prone so that it can't follow its route stays where it is, and is asked for a new route if something still compels it (A160). One that the attack frees from what compels it still finishes its route if it can, makes no save for it, and keeps the rest of its turn (A96).

**Rules basis / gap:** `spells.md`, "Scorching Ray" and "Eldritch Blast" create all their rays and beams in the casting, and "Chromatic Orb" makes the orb leap; `rules-glossary.md`, "Incapacitated" and "Unconscious" stop actions and break Concentration, and say nothing of a spell that is already cast. `playing-the-game.md`, "Making an Attack" starts every attack, also one that is part of a spell, with choosing a target, which would let the caster aim each ray in turn; in the model all rays are aimed before the first roll (A180), so nothing is left to choose. The other reading, that the rest of the spell is lost because each ray is an attack the caster makes, has no text either, and it would make the outcome depend on the order in which the rays are rolled. Cleave (`equipment.md`, "Mastery Properties") and Horde Breaker (`classes.md`, "Level 3: Hunter's Prey") are different: each begins another attack. `spells.md`, "Flame Blade" lasts for its duration and "Vampiric Touch" lets its caster make the attack again until the spell ends; neither says that an attack that has hit is undone when the spell ends. "Flame Blade" adds "If you let go of the blade, it disappears", and an Unconscious creature drops what it holds, but the attack had already hit by then, and the rule ends the blade, not the hit. A ram with Flaming Sphere goes on once the creature has failed its save: "Flaming Sphere" asks for the save when the sphere enters the creature's space, and not that the sphere is still there when the damage is rolled. The other areas ask for their saves in the same way, while "Web" gives the Restrained condition only "while in the webs". `rules-glossary.md`, "Ready [Action]" makes a spell dissipate when the Concentration that holds it breaks, but a spell being released is no longer held. An Opportunity Attack "occurs right before" the creature leaves its attacker's reach (`playing-the-game.md`, "Opportunity Attacks"), so the rest of a move is still to come, unlike the damage of an attack that has hit. "Haste" gives its action until the spell ends, and an attack takes that action when it begins.

**Implementation limit:** Cloudkill's fog moves at the start of its caster's turn. When a Reaction to a save against it there ends the spell, the rest of that save is lost: the creature takes no damage.

## A199: A Giant Ancestry benefit after a hit is offered while a use is left, and spends it when taken

**Assumption:** Fire's Burn and Frost's Chill are offered with a hit's damage, as Sneak Attack is (A88). Their die joins the hit's damage roll, so a Critical Hit doubles it too. Frost's Chill lowers the target's Speed only if the hit dealt damage, and each of its reductions applies, as each Stunning Strike's halving does (A82). Hill's Tumble is offered once the hit has dealt damage, as Slow is, and only against a Large or smaller creature that can have the Prone condition. Each is offered at every such hit while a use is left, with no limit per turn, and a use is spent when the benefit is taken, even if the damage then comes to 0 or the target is already Prone.

**Rules basis / gap:** `character-origins.md`, "Goliath", says "When you hit a target with an attack roll and deal damage to it, you can also deal" the damage, but not whether the choice comes before the damage is known, how often it can be made, or when a use is spent. `spells.md`, "Combining Spell Effects", covers only spells, and Frost's Chill names no cap, while Slow (`equipment.md`) and Hamstring Blow (`classes.md`) name theirs.

The hit's damage is counted with the benefit's own die in it: a Longsword's hit on an Ochre Jelly, which is immune to Slashing damage, still deals Fire's Burn's Fire damage. A Wild Shape form keeps no species trait, so its hits offer none of these benefits (`classes.md`, "Level 2: Wild Shape", "Game Statistics").

**Implementation limit:** A Battle offers these benefits on a creature hit by a weapon or an Unarmed Strike, True Strike's weapon attack included, not on other spell attacks or on hits on objects. The creation question and the Character Sheet say so. It doesn't offer Hill's Tumble on the second creature that Cleave hits.

## A201: Stone's Endurance is offered once an attack's damage is rolled, and reduces it before Resistance

**Assumption:** A Battle offers Stone's Endurance to a Goliath that chose it once an attack roll hits it and the attack's damage is rolled, before the damage is applied, while the Goliath has its Reaction and a use left. The 1d12 roll plus the Constitution modifier lowers the attack's damage before Resistance and Vulnerability, shared across its damage types in proportion, as Cutting Words's reduction is, and never below 0. A total below 0 reduces nothing. A use is spent when the Reaction is taken, even if the damage then comes to 0.

**Rules basis / gap:** `character-origins.md`, "Goliath", says "When you take damage, you can take a Reaction to roll 1d12. Add your Constitution modifier to the number rolled and reduce the damage by that total", but not whether the Reaction comes before or after the amount is known. `playing-the-game.md`, "Reactions", says "a Reaction takes place immediately after its trigger unless the Reaction's description says otherwise". This one reduces "the damage", so it must come before the damage is applied; once the damage is known the player can judge whether to spend a use. The SRD names no split across damage types, so the Battle uses the split it already uses for Cutting Words. Deflect Attacks and Uncanny Dodge (`classes.md`) come at the hit, because their rules start "When an attack roll hits you" and "When an attacker that you can see hits you with an attack roll". `playing-the-game.md`, "Order of Application", applies "adjustments such as bonuses, penalties, or multipliers" first, then Resistance and Vulnerability.

A Wild Shape form keeps no species trait (`classes.md`, "Level 2: Wild Shape", "Game Statistics"), so damage to a Goliath in a form offers no Stone's Endurance.

**Implementation limit:** A Battle offers Stone's Endurance only on the rolled damage of an attack roll that hits the Goliath, from a weapon or a stat block attack, True Strike's weapon attack and an Opportunity Attack included. It doesn't offer it on damage without an attack roll (a saving throw, an area, falling, an ongoing effect), on a character's spell attack, or on fixed damage such as Graze's. The creation question and the Character Sheet say so.

## A224: Storm's Thunder is offered once a creature's damage is dealt, and its 1d8 is damage from the Goliath

**Assumption:** A Battle offers Storm's Thunder to a Goliath that chose it once a creature's attack or spell has dealt damage to it, while the Goliath has its Reaction and a use left and the creature is within 60 feet. The creature that made the attack or cast the spell is the creature that dealt the damage. The Battle takes the distance from the attack or the spell when the table reported it; otherwise the question about the damage asks the table whether the creature is within 60 feet. The Goliath doesn't need to see the creature. The 1d8 Thunder damage is damage from the Goliath to that creature: Resistance and what else changes damage taken apply. A use is spent when the Reaction is taken.

**Rules basis / gap:** `character-origins.md`, "Goliath", says "When you take damage from a creature within 60 feet of you, you can take a Reaction to deal 1d8 Thunder damage to that creature", but not when the damage counts as taken or how the distance is known. `playing-the-game.md`, "Reactions", says "a Reaction takes place immediately after its trigger unless the Reaction's description says otherwise", and the trigger is the damage taken, so the Reaction comes after it is dealt, as Hellish Rebuke's does. The rule names no sight, so a creature the Goliath can't see triggers it too.

A Wild Shape form keeps no species trait (`classes.md`, "Level 2: Wild Shape", "Game Statistics"), so damage to a Goliath in a form offers no Storm's Thunder. Storm's Thunder is neither an attack nor a spell, so a Goliath in the form of a misty cloud can take it (`spells.md`, "Gaseous Form": "the target can't attack or cast spells"). A barrier that encloses one of the two creatures keeps the Reaction from the other, as it does for Retaliation.

**Implementation limit:** A Battle offers Storm's Thunder only where it knows that the creature is within 60 feet: from an attack's or a spell's reported distance, or from the table's answer where the question about the damage asks it. Weapon and stat block attacks (an Opportunity Attack included), spell attacks, spells that target creatures, Hellish Rebuke and Fire Shield ask it. It isn't offered on the damage of an area that stays, damage at the start or end of a turn, a fall, a glyph, a granted area action or Deflect Attacks's redirected attack. Where a creature within 60 feet damages the Goliath and the Battle offers no Reaction, the table applies the benefit; the creation question and the inspection of the Character Sheet say so.

When one act damages two Goliaths and the first one's Storm's Thunder kills the creature, the second is still offered the Reaction. Its player declines it, or the use is spent for nothing.

The creature that the 1d8 damages can take a Reaction to it only where the Battle already knows what that Reaction needs, such as its own Storm's Thunder after an attack that reported the distance. The roll's question asks the table nothing more, so a Reaction that needs sight, such as Hellish Rebuke, isn't offered to it.

### Stat Block Attacks and On-Hit Effects

## A110: The table says how far an attacker moved straight at its target

**Assumption:** For straight-movement rider attacks (such as Elk's Ram and the
alternate-damage Rams of Goat and Giant Seahorse), the table states the
straight-approach distance in target facts; omitted distance counts as none (the
engine does not infer straight lines from recorded movement). Both
extra/alternate damage and Prone require the distance and size limit judged when
the attack is made; Immunity to Prone does not prevent extra damage. Readied
attacks ask for distance; Opportunity Attacks do not ask, but honor any distance
the table states.

**Rules basis / gap:** `animals.md`, "Elk" (and similar entries) defines neither
what counts as "straight" nor how close to the hit the move must be, and the
engine records only scalar distance moved rather than path geometry.

## A113: A Stat Block attack whose bonus fits several abilities uses Strength in melee and Dexterity at range

**Assumption:** A Stat Block attack roll's ability is the one whose modifier
plus Proficiency Bonus equals the printed bonus. When multiple abilities fit:

- melee attacks use Strength, or Dexterity if Strength does not fit;
- ranged attacks use Dexterity, or else the single non-Strength ability that
  fits (the creature's spellcasting ability for all matching SRD attacks such as
  Djinni's Storm Bolt, Drider's Poison Burst, Mummy Lord's Channel Negative
  Energy, and Priest/Priest Acolyte's Radiant Flame);
- a "Melee or Ranged Attack Roll" uses one ability determined by the melee rule
  (e.g., Guard's Spear uses Strength both melee and thrown);
- if none of the above selects one (neither Strength nor Dexterity in melee, or
  multiple non-Strength/Dexterity abilities at range), any fitting ability may
  be authored;
- Constitution applies only when no other ability fits (Iron Golem's Fiery Bolt,
  Stone Golem's Force Bolt, Violet Fungus's Rotting Touch).

**Rules basis / gap:** `monsters.md`, "Attack Notation" prints only the bonus,
not the ability. `playing-the-game.md`, "Attack Roll Abilities" and
`equipment.md`, "Thrown" establish default STR/DEX/spellcasting mappings (needed
for ability-keyed effects such as Ray of Enfeeblement's Disadvantage on
Strength-based D20 Tests).

## A115: The table says where an attack's push or pull leaves its target

**Assumption:** For Stat Block push or pull riders (such as Satyr's Hooves,
Merrow's Harpoon, Shambling Mound's Charged Tendril), the table states the
displacement distance and destination (or blockage) in target facts; omitted
facts leave the target unmoved. The engine validates direction and distance (up
to printed distance for "up to", exact distance for fixed pulls) while the table
ensures straightness and free space. Displacement applies only on a hit within
the size limit; mismatched attacker/target or non-moving attacks are rejected.
Movement applies with the hit before damage (reported once the attack ends),
provokes no Opportunity Attacks, and adds push distance to the table-stated
attack distance to end grapples exceeding reach. Non-movement riders (Balor's
Prone, Fire Giant's Disadvantage) do not depend on whether movement occurred.

**Rules basis / gap:** `monsters-A-Z.md` omits obstacle handling and the engine
stores no map geometry; `playing-the-game.md`, "Opportunity Attacks" exempts
forced movement from provoking.

## A118: When a Stat Block attack's hit calls for a saving throw, and who is an elf

**Assumption:** A Stat Block on-hit saving throw ("is subjected to the following
effect", such as Ghoul's Claw) always comes after attack damage, ordered with
other post-damage hit effects (A88) and never before damage. A Reaction to the
damage (Hellish Rebuke) precedes the save, so the target can take a Reaction
that a failed save would prevent. A target killed by the damage makes no save
(0 Hit Points and alive still saves); if a damage Reaction kills the attacker,
the target still saves. Conditions from a failed save follow A129. Creature-type
exclusions (Undead for Ghoul/Ghast) suppress the save automatically; because the
engine does not track elf species, Ghoul hits still ask for the save with an
elf-exemption notice and the table returns no outcome for an elf.

**Rules basis / gap:** `monsters-A-Z.md` sequences the save after damage despite
`rules-glossary.md`, "Simultaneous Effects", `playing-the-game.md`, "Reactions"
places damage Reactions immediately after damage, and generic humanoid stat
blocks omit species.

## A120: When a hit's failed saving throw has degrees, and what Petrified keeps off

**Assumption:** For graded or two-stage on-hit saves (such as Homunculus's Bite
and Cockatrice's Petrifying Bite):

- The table decides failure-by-5+ from the standing roll after rerolls and added
  dice; automatic failures without a roll take the ordinary failure.
- Homunculus's shorter Poisoned and 1-minute Poisoned can coexist: a lesser
  later failure never shortens the minute (only the Bite's damage wakes the
  target), while a later failure-by-5+ restarts the minute and re-applies
  Unconscious. Ending Poisoned ends the dependent Unconscious; Poisoned Immunity
  prevents both, while Unconscious-only Immunity leaves 1-minute Poisoned.
- Cockatrice's repeated save occurs only while the first failure's Restrained
  lasts (bitten on its own turn -> end of its following turn; dead or under
  Sleep -> end of its next taken turn per A73). Another bite starts at its own
  first failure. A target immune to Petrified loses Restrained on its second
  failure.
- Pre-existing Poisoned is suppressed while Petrified and resumes afterward if
  duration remains.

**Rules basis / gap:** `monsters-A-Z.md`, "Homunculus" and "Cockatrice" do not
define failure margins on automatic failures or repeated-bite behavior;
`rules-glossary.md`, "Petrified" and "Immunity" grant Poisoned Immunity without
specifying whether pre-existing poison ends or is suspended while immune.

## A122: A hit's Poisoned that the target saves against each turn

**Assumption:** For hit-applied recurring-damage Poisoned with end-of-turn saves
(such as Pit Fiend's Bite):

- The table rolls the start-of-turn Poison damage (6d6) whether the Bite's hit
  damage was rolled or static.
- "After 1 minute, it succeeds automatically" ends the effect 1 minute after the
  hit with no remaining save.
- A later failed save against the same Pit Fiend replaces the effect and resets
  the 1-minute timer; a later success changes nothing. Another Pit Fiend's Bite
  is an independent effect with its own damage and saves.
- Ongoing damage and blocked healing follow that Bite's own Poisoned (A129);
  ending it stops both and ends saves. Poisoned Immunity or Petrified suppresses
  the damage and healing ban, while the target still repeats saves and may end
  the effect early.

**Rules basis / gap:** `monsters-A-Z.md`, "Pit Fiend" and `rules-glossary.md`,
"Condition" and "Damage Notation" leave reapplication, multi-attacker damage
stacking, and "While Poisoned" scoping ambiguous.

## A128: What a Stat Block attack's grapple holds

**Assumption:** An on-hit grappling attack holds as many creatures as body parts
named in its text: two for "from one of two claws" (Giant Crab), and one for
"from both claws" or unnamed parts (Crocodile's Bite). While all parts hold
creatures, the attack can target only a currently held creature. A creature can
be in at most one grapple at a time regardless of source: hitting an
already-Grappled creature deals damage without starting a second grapple, and an
Unarmed Strike cannot grapple it either. A grapple also ends when the grappler
loses the holding attack (such as leaving Wild Shape).

**Rules basis / gap:** `rules-glossary.md`, "Grappling" limits each body part to
one target and bars targeting another while holding, without stating unnamed-part
capacity or whether multiple grapples can hold one creature.

## A129: How a Stat Block attack's condition until a turn works

**Assumption:** An on-hit condition lasting until a turn boundary (such as Bone
Devil's Infernal Sting) applies with the hit's damage as one step. Reactions to
the damage roll (Cutting Words) precede it, while Reactions to damage dealt
(Hellish Rebuke) follow the whole step (A90)—so Incapacitated or no-Reaction
riders (Balor's Lightning Blade) block Hellish Rebuke, and Speed reductions
(A137) apply immediately. "Until the end of its next turn" never expires on the
hit's own turn. Repeat hits by the same creature's same attack replace the prior
instance. "Until this poison ends" and "While Poisoned, the target can't regain
Hit Points" track only that attack's own Poisoned condition: ending it early or
gaining Immunity/aura/item protection restores healing, and Poisoned from another
source does not sustain it.

**Rules basis / gap:** `monsters-A-Z.md`, `playing-the-game.md`, "Reactions",
and `rules-glossary.md`, "Condition" leave intra-hit Reaction timing,
rehit-duration replacement, and "While Poisoned" scoping unspecified.

## A131: A hit's Poisoned whose saves come after the battle

**Assumption:** For on-hit Poisoned with post-battle save cadences (every 24
hours for Death Dog's Bite; on finishing a Long Rest for Otyugh's Bite), no
battle turn ends the condition; absent removal, the target carries it out of
battle. Death Dog's "Subsequent Failures" apply only to its repeated 24-hour
saves: failing a save against a second in-battle Bite does not reduce the Hit
Point maximum of an already-Poisoned target.

**Rules basis / gap:** `monsters-A-Z.md`, "Death Dog" and "Otyugh" and
`rules-glossary.md`, "Condition" do not clarify whether a second bite counts as
a "Subsequent Failure"; tying it to the repeated save follows the text order and
A120.

**Implementation limit:** Later saves and their penalties are left to the table
(the attack records DC, cadence, and cost in `laterSave`, but the engine does
not prompt at Long Rests or elapsed days). Character Sheets retain Poisoned
without source provenance, and completing a Long Rest restores full Hit Point
maximum unless adjusted by the table.

## A137: Each hit's Speed decrease applies

**Assumption:** Stat Block on-hit Speed reductions lasting until the end of the
target's next turn (such as Frost Giant's Great Bow and Merfolk Skirmisher's
Ocean Spear) stack on every hit (two Great Bow hits reduce Speed by 20 feet).

**Rules basis / gap:** `monsters-A-Z.md` states no cap and the SRD has no
general overlap limit for repeated uses of one feature (A82), whereas
`equipment.md`, "Slow" explicitly prints a 10-foot cap where non-stacking is
intended.

## A145: When the attack a hit grants can be made

**Assumption:** When Allosaurus's Claws hit after a 30-foot straight move, the
granted Bite costs no action and may be made any time before the Allosaurus's
turn ends, including after further movement (table judges reach), as an ordinary
attack (with Advantage against the Prone target). Three boundary cases:

- Claws made on another creature's turn (Opportunity Attack or Readied attack)
  knock Prone but grant no Bite (the Reaction paid for one attack).
- An Allosaurus under Slow gets no Bite.
- A target immune to Prone can still be bitten.

**Rules basis / gap:** `animals.md`, "Allosaurus" omits timing and action cost;
`rules-glossary.md`, "Opportunity Attacks" restricts the Reaction to one melee
attack, and `spells.md`, "Slow" limits Attack-action attacks without addressing
hit-granted attacks.

## A154: How an attached monster moves, comes off and suffocates its target

**Assumption:** On a hit, Stirge, Cloaker, or Darkmantle attaches to its target:

- An attached monster moves with its target and must detach before any other
  movement (having no movement while attached except detaching). Darkmantle's
  attachment-imposed 0 Speed does not stop spending 5 feet to detach, whereas 0
  Speed from any other cause does.
- "A creature within 5 feet of it" is measured from the monster (table-judged;
  differs from target distance only for Large+ targets). Only Darkmantle's
  target can take an action to detach it.
- Attachment ends on detachment, either creature's death, leaving the battle or
  battlefield (Banishment), or table-ruled separation (teleportation, push). An
  Incapacitated monster stays attached. Any number of monsters may attach to one
  target. Size limits apply only at the hit; later size changes detach or
  uncover nothing.
- Cloaker halves damage left after its own Resistances, Immunities, and
  Vulnerabilities (round down), and its target takes that exact halved amount
  without applying its own Resistances—even from the blow that kills the
  Cloaker. The target makes its own Concentration save and may use Relentless
  Endurance wherever offered.
- An attached, non-covering Darkmantle covers its target on a later hit (gaining
  Advantage from being attached).
- A covered target suffocates immediately with no breath-holding, gaining 1
  Exhaustion level at the end of each of its turns (1 regardless of how many
  monsters cover it, unless Exhaustion-immune). All Exhaustion levels gained
  this way clear once uncovered, including after death (if revived, it can
  breathe). Gaining level 6 counts as an instant non-damage kill negated by
  Death Ward (consuming Death Ward, leaving 5 levels until the next covered
  turn-end).

**Rules basis / gap:** `monsters-A-Z.md`, "Stirge", "Cloaker", and "Darkmantle",
`playing-the-game.md`, "Order of Application", `rules-glossary.md`, "Exhaustion"
and "Suffocation", and `spells.md`, "Death Ward" leave non-detachment end
conditions, post-defense shared damage, immediate suffocation vs.
breath-holding, and Death Ward vs. Exhaustion 6 unspecified.

## A158: When a rug smothers its target, and what a grapple against teleporting stops

**Assumption:** On a hit, the Animated Rug of Smothering chooses whether to
smother after the hit settles and before damage is rolled:

- Offered only when the grapple can take hold (target is Medium or smaller, not
  immune to Grappled, and not already Grappled per A128); otherwise it deals
  damage.
- Smothering deals no damage from any source.
- While grappling, the rug cannot use Smother at all—not against the held
  target, nor as an Opportunity or Readied attack.
- The target takes smothering damage at the start of its own turns (not on
  grapple start), suffocates and shares the rug's damage per A154, and loses all
  smothering effects however the grapple ends.
- A creature held by Tarrasque's Bite ("can't teleport") is not offered
  self-only teleport spells (such as Misty Step) or Dimension Door, and another
  caster can't bring it along with Dimension Door; the table rules on other
  teleportation.

**Rules basis / gap:** `monsters-A-Z.md`, "Animated Rug of Smothering" and
"Tarrasque" do not specify smother-choice timing, off-turn attack availability
while grappling, or whether a creature barred from teleporting can still spend a
slot on a failing teleport.

## A229: One damage takes its Concentration saves in the order of the damage

**Assumption:** When one damage asks several creatures for Concentration saves,
the battle takes the saves in the order in which it deals the damage. For a
spell that calls for a save, that is the order in which the table lists the
targets' saves. The person whose turn it is sets the order there, and the
battle doesn't ask for it in another question.

- A save waits while an earlier save without an answer could change it, so the
  table sees which save comes first.
- A failed save ends that Concentration, and all that ends with it, before the
  later saves. A save after Bless has ended gets no d4. A creature that the end
  of Haste leaves Incapacitated loses its own Concentration without a save. A
  creature that has failed is not asked again in the same damage.
- All of the damage comes before all of the saves, and so does every drop to 0
  Hit Points, also that of a creature that is listed later. A creature that its
  own damage, the damage it shares (Warding Bond), or both drop to 0 loses
  Concentration and makes no save, and its auras and its Warding Bond no longer
  help the others' saves.
- Whatever decides who drops is asked before the saves, in the order of the
  damage: a way to avoid 0 Hit Points (Relentless Endurance), or whether a
  creature that dropped was an enemy (Dark One's Blessing). Temporary Hit Points
  gained that way count against the damage that comes later.
- Damage shared through Warding Bond is dealt after the damage it comes from, so
  the warded creature saves before the one that warded it.

**Rules basis / gap:** `rules-glossary.md`, "Simultaneous Effects" lets the
person whose turn it is order things that happen at the same time.
`rules-glossary.md`, "Concentration" ends an effect when its creator loses
Concentration, and ends the Concentration of a creature that is Incapacitated.
`spells.md`, "Bless" adds the d4 only "before the spell ends", "Haste" leaves
its target Incapacitated "When the spell ends", and "Warding Bond" ends "if you
drop to 0 Hit Points". The rules don't say how a table states the order.

**Implementation limit:** Only the damage of a spell whose one saving throw
halves or avoids it, dealt as the spell is cast (such as Fireball or Cone of
Cold), follows all of this. The area of a magic item (such as the Necklace of
Fireballs, A169) also asks one save at a time, and a failed save ends
Concentration before the later ones. But it deals each creature's damage in
turn, so a creature listed later drops only after the earlier saves. Ice Knife,
Magic Missile, later damage from a spell (such as Call Lightning's later strikes
or Glyph of Warding), Dragon's Breath, monster area saves and other damage to
several creatures at once still ask every save together.

## A230: Concentration lost while a readied spell is released doesn't start again

**Assumption:** The Concentration that holds a readied spell becomes the
spell's own Concentration when the released spell takes effect, if the spell
has one. If the caster loses it before that, it stays lost. That happens when a
Reaction in the middle of the release makes the caster fail its Concentration
save, or leaves it Incapacitated or dead. The spell still does what it does at
once, and everything that lasts with Concentration is lost:

- Mind Spike deals its damage. Its caster doesn't know the target's location.
- Phantasmal Killer deals its damage. Its target has no Disadvantage, and makes
  no saves at the end of its turns.

The same holds when the released spell's own damage drops its caster. A caster
that survives that damage makes no Concentration save for it, because the
spell's own Concentration starts with that effect. A spell
whose effect starts no Concentration, such as Mind Spike after a successful
save, leaves none.

**Rules basis / gap:** `rules-glossary.md`, "Ready [Action]": "holding on to the
spell's magic requires Concentration, which you can maintain up to the start of
your next turn. If your Concentration is broken, the spell dissipates without
taking effect." `rules-glossary.md`, "Concentration": "If the effect's creator
loses Concentration, the effect ends." and "Your Concentration ends if you have
the Incapacitated condition or you die." `spells.md`, "Mind Spike": "**Duration:**
Concentration, up to 1 hour" and "On a failed save, you also always know the
target's location until the spell ends".

The rules don't say what happens to Concentration at the release, or when it
breaks after the release has begun. There are two readings:

- The caster concentrates on one spell all along, first to hold it and then to
  sustain it. Concentration that breaks on the way is broken for that spell.
- The hold and the spell need Concentration separately. The hold ends at the
  release, and the spell starts its own when it takes effect, whatever happened
  to the hold.

The battle takes the first. A190 already lets a spell go on once its release has
begun, but keeps broken Concentration broken. With the second, the failed save
would cost the caster nothing. A spell cast on the caster's own turn is
different: nothing is held yet when its target fails the save, so a Reaction to
that save finds no Concentration on the spell to break. A caster that such a
Reaction leaves Incapacitated can't concentrate in either case.
