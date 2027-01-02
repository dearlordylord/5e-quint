# Spells, Items, Weapons, and Classes

Part of [Modeling Assumptions](../../ASSUMPTIONS.md). Records rules choices where SRD 5.2.1 is silent or ambiguous.

### Weapons, Hands, Grip, Swaps, and Ammunition

## A8: Light-property extra attack uses melee weapons

**Assumption:** The Light-property extra attack is permitted only when both weapons are Light Melee weapons. "Melee weapon" refers to the weapon's category rather than the attack mode, so a thrown Light Melee weapon (such as a Dagger) can trigger or make the extra attack.

**Rules basis / gap:** `equipment.md`, "Light" dropped 2014's melee-only wording and allows an extra attack with any different Light weapon. Restricting both weapons to Melee weapons is an explicit model narrowing rather than a RAW requirement.

## A57: A thrown weapon is not held with two hands for its damage

**Assumption:** A thrown attack with a Two-Handed or Versatile Melee weapon does not receive the damage die floor granted to a Melee weapon held with two hands (such as Great Weapon Fighting), regardless of the loadout's recorded grip.

**Rules basis / gap:** `feats.md`, "Great Weapon Fighting" requires a Melee weapon "you are holding with two hands," while `equipment.md`, "Thrown" makes the attack ranged and "Versatile" applies only to melee attacks. Because the SRD does not say whether a thrown weapon still counts as held when damage is rolled, the model treats releasing the throw as no longer holding it.

## A58: Any weapon may be held with both hands

**Assumption:** A loadout's main weapon starts battle in a one-handed or two-handed grip (changeable during battle per A65). Any weapon may take a two-handed grip, which occupies both hands (precluding a shield, off-hand weapon, grapple, or held object) and deals Versatile damage on melee attacks. A Two-Handed weapon may be held one-handed, but attacking with it requires a two-handed grip.

**Rules basis / gap:** `equipment.md`, "Two-Handed" requires two hands only when attacking, and "Versatile" grants its alternate damage on two-handed melee attacks. The SRD does not forbid holding other weapons with both hands.

**Implementation limit:** Creation's weapon question offers only the grips that change an attack: a Two-Handed weapon in the two-handed grip, a Versatile weapon in each grip, and any other weapon in the one-handed grip. A Shield beside a two-handed grip is refused. After creation, set_equipment_loadout can set any grip this ruling allows.

## A60: The free object interaction belongs to the creature's own turn

**Assumption:** Battle offers one free object interaction only on a creature's own turn while it can act (not Incapacitated and not under Command's Halt), untied to a specific moment of movement or action; additional interactions—or an object the table rules requires an action—take Utilize. Off its turn a creature has no free interaction, even during Readied movement, though Ready may hold an object interaction whose release spends that Readied Utilize action regardless of table ruling. Reach to a fallen weapon and exceptional off-turn interactions remain Table Decisions.

**Rules basis / gap:** `playing-the-game.md`, "Your Turn" allows one free object interaction during a move or action, while `rules-glossary.md`, "Ready" and "Incapacitated" and `spells.md`, "Command" (Halt) govern held actions and inability to act. Because the SRD does not say whether an unable-to-act mover or a Reaction/Readied move gets a free interaction, the model confines free interaction to an active own turn and keeps reach with the table.

## A63: A weapon change after an attack comes before the next attack

**Assumption:** Each attack of a creature's Attack action on its own turn—including a Grapple or Shove replacing one of those attacks—can equip or unequip one owned weapon either before or after that attack. An after-attack change expires at the next attack of that Attack action (including if that next attack carries its own before-attack change) or at the end of the turn; other attacks (such as a Bonus Action off-hand attack or a Flurry of Blows Grapple or Shove) carry no change and leave any pending window open. Preparing Ready grants no weapon change (including for a held Grapple or Shove), and no non-Readied Reaction attack (such as an Opportunity Attack) carries one. A Readied Attack carries one change at release: either before the attack (after which the readied attack must remain legal) or after it, chosen before the roll against expected post-attack hands and executed after hit/damage Reactions only if the reactor can still act, the required hand is free (so a successful Grapple can block a preselected equip while a resisted one leaves the hand free), and the weapon is still where needed. Where a dropped weapon lands is asked at release; pickup reachability remains a Table Decision (A60).

**Rules basis / gap:** `rules-glossary.md`, "Attack [Action]" ("Equipping and Unequipping Weapons") and "Unarmed Strike" permit one weapon change before or after each attack of the Attack action, whereas "Ready" holds an action and "Opportunity Attacks" is a single Reaction attack. The SRD does not bound how long an after-attack window waits, when a Readied after-change commits, or where dropped weapons land; the model closes the window at the next Attack-action attack, commits a Readied after-change at release, and delegates drop location to the table.

**Implementation limit:** Battle brings in only owned weapons it can execute (others stay out as if left behind); picking up a fallen weapon restores only a loadout weapon to its own slot; an after-change on a Readied throw cannot name the thrown weapon (which rests where it lands); Wild Shape's equipment choice includes carried spare owned weapons, while weapons already on the ground remain there.

## A64: A stat block's ammunition attack needs no free hand

**Assumption:** Battle enforces the free-hand loading requirement only for a character's Ammunition weapon; a Stat Block attack that expends ammunition is offered regardless of what else the creature holds, as long as it carries the ammunition.

**Rules basis / gap:** `equipment.md`, "Ammunition" requires a free hand to load a one-handed weapon, while `monsters.md`, "Ammunition and Ranged Attacks" says only that monsters carry needed ammunition and `monsters-A-Z.md` stat blocks never specify hand occupancy. Lacking hand facts, Battle accepts Stat Block attacks as written.

## A65: A creature changes its weapon grip for free on its own turn

**Assumption:** Switching a held main weapon between one-handed and two-handed grip costs no action, Bonus Action, movement, or object interaction, and is offered on the creature's own turn while not Incapacitated—including while Command's Halt applies, since a grip change is neither a move nor an action. Taking a two-handed grip requires the other hand free of any shield, off-hand weapon, grapple, or held object; attacking with a Two-Handed weapon still requires a two-handed grip (A58). Off-turn grip changes are left to the table outside Battle.

**Rules basis / gap:** `equipment.md`, "Versatile" allows one- or two-handed use without stating a cost or timing, and neither `rules-glossary.md`, "Attack [Action]" (equipping/unequipping) nor `playing-the-game.md`, "Your Turn" charges for changing grip on an already-held weapon. Battle adds no unstated cost and confines it to an active own turn, parallel to A60.

## A105: Nick acts on the extra attack's own weapon, and the turn has one Light extra attack

**Assumption:** Nick applies when the weapon making the Light property's extra attack has the Nick Mastery Property and the character can use it, moving that extra attack into the Attack action already taken (no Bonus Action spent, available for the rest of the turn like remaining Attack-action attacks) while keeping the Light property's damage rule (no positive Ability Modifier without Two-Weapon Fighting). A turn permits at most one Light-property extra attack by either route: once taken, neither Nick nor the Bonus Action route is offered again that turn even after another Light attack, and when Nick applies Battle offers only the Nick route.

**Rules basis / gap:** `equipment.md`, "Nick", "Light", and "Mastery Properties" allow making the Light extra attack as part of the Attack action "only once per turn" without stating which of the two Light weapons must have Nick or whether both routes can occur in one turn. Because a Mastery Property is used by attacking with its weapon, the model binds Nick to the extra-attack weapon and caps the turn at one Light extra attack total.

## A109: A monster's thrown weapons are counted from its Gear

**Assumption:** On a "Melee or Ranged Attack Roll," the monster chooses melee or ranged per attack. When the attack uses a weapon from the Stat Block's Gear entry (an unnumbered entry counts as 1), each accepted ranged attack—hit or miss—consumes one copy, and once none remain the melee option is unavailable too. Weapons whose Stat Block specifies they return after a ranged attack (such as the Salamander's Flame Spear or Solar's Flying Sword) and weaponless attacks (such as the Mage's Arcane Burst) never run out.

**Rules basis / gap:** `monsters.md`, "Gear" lists a monster's carried equipment and `equipment.md`, "Thrown" throws the weapon itself, though the SRD does not explicitly say Gear caps attacks. Explicit return clauses on returning weapons (`magic-items.md`, "Dwarven Thrower", plus returning monster weapons) corroborate treating ordinary thrown weapons as no longer in hand after hitting or missing.

**Implementation limit:** Picking up a monster's thrown weapon during battle is not modeled.

## A111: A magic weapon's bonus and its magic ammunition's bonus add together

**Assumption:** A ranged attack adds the attack-and-damage bonus of the firing weapon (its own +1/+2/+3 or Magic Weapon) and the bonus of the fired ammunition piece (for example, a +2 Longbow firing a +1 arrow adds +3 to both rolls). The piece is expended hit or miss for the battle; post-battle recovery and the loss of magic on a hit stay with the table.

**Rules basis / gap:** `magic-items.md`, "Weapon, +1, +2, or +3" and "Ammunition, +1, +2, or +3" each grant their bonus independently to rolls made with that item, and `equipment.md`, "Ammunition" expends one piece per attack. Because the SRD does not say whether the two distinct items stack or take the higher bonus, the model adds both.

## A186: Sacred Weapon starts the Attack action and leaves all of its attacks

**Assumption:** A Paladin uses Sacred Weapon as the Attack action begins, before its first attack; activating it spends the Attack action and leaves all of that action's attacks (including Extra Attack, with Grapple and Shove counting as attacks) still to make, and only attacks may follow. It is not offered after an attack of the action is made, nor again on remaining attacks—so a Paladin who takes Action Surge with an attack still left is not offered Sacred Weapon for the second Attack action until that remaining attack is spent—and it cannot be used on an Attack action with no target in reach.

**Rules basis / gap:** `classes.md`, "Level 3: Sacred Weapon" triggers "when you take the Attack action," while `rules-glossary.md`, "Attack [Action]" and `classes.md`, "Level 5: Extra Attack" define the action's attacks without saying whether Sacred Weapon can be inserted between attacks. Because the feature makes no attack itself, the model leaves all attacks intact and pins "when you take the Attack action" to the action's start.

### Spellcasting, Combining Spell Effects, and Spell Damage

## A1: Spell invocation requires ability to act

**Assumption:** A Spell Invocation can spend its spell resource and start Concentration only when the caster has Hit Points above 0 and can take the required action.

**Rules basis / gap:** `rules-glossary.md`, "Incapacitated" and "Concentration", `spells.md`, "Casting Time", and `playing-the-game.md`, "Dropping to 0 Hit Points" restrict actions and Concentration without separately barring slot expenditure when the required action cannot be taken. The model extends those restrictions to slot expenditure and starting Concentration.

## A49: Enlarge/Reduce creature effects are target-exclusive

**Assumption:** For the creature-target branch of Enlarge/Reduce, a new concentrated casting replaces any existing concentrated Enlarge/Reduce effect on that target—including when switching between Enlarge and Reduce—so at most one contributes active Size, Strength roll modes, and attack damage adjustment. A non-Concentration size change (such as a potion's or Glyph of Warding's) is not replaced: it stays stored beneath the newer effect with its duration running and resumes if the newer effect ends first.

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" and "Enlarge/Reduce" prevent combining same-spell effects and keep overlapping durations running, but do not specify how opposite Enlarge/Reduce modes compare or transition. The model makes concentrated castings target-exclusive while preserving underlying non-Concentration durations.

## A79: One casting of a spell applies at a time, and potency is the average

**Assumption:** Each roll-modifier effect carries its source spell record (regardless of caster, character spellcasting, or Stat Block). Among overlapping castings of the same spell on a creature, only one applies at a time—the most potent, or the most recent on a tie—combined before roll matching across all rolls the spell can affect (so a newer Guidance for Perception suppresses an earlier Guidance for Stealth, leaving Stealth without Guidance while both last). Potency is the magnitude of the effect's average modifier (flat amount or die average); suppressed castings remain stored until they expire and resume once the active one ends.

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" applies the most potent overlapping effect (or most recent when tied) using only "highest bonus" as an example, without specifying how dice compare to flat numbers or whether differing spell choices combine globally. The model compares averages and treats duration overlap as the sole combining condition.

## A81: A numeric spell effect is as potent as the size of its change

**Assumption:** Overlapping castings of the same spell combine separately per numeric effect kind—Armor Class bonus, Speed change in feet, Speed ratio, and Hit Point Maximum increase—breaking ties by most recent (A79). AC bonuses and Hit Point Maximum increases compare by amount; flat Speed changes compare by absolute feet added or removed; Speed ratios compare by change factor up or down (so doubling and halving tie, and all Speed-0 effects tie).

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" gives only "the highest bonus" as an example of potency and does not state how penalties or ratios compare. The model compares each numeric effect kind by the magnitude of its change.

## A85: A Concentration spell whose effects have all ended ends the caster's Concentration

**Assumption:** When every effect of a Concentration spell has ended on every creature (for example, every target of Sleep, Hypnotic Pattern, or Hideous Laughter has been woken, shaken, or saved), the caster's Concentration on that spell ends automatically.

**Rules basis / gap:** `rules-glossary.md`, "Concentration" states break conditions and voluntary ending without addressing a spell with no remaining effects. The model ends Concentration because nothing remains to sustain. The death of a target is no such end: a dead creature keeps the effects on it (`rules-glossary.md`, "Dead"), and Hunter's Mark goes on after its target drops to 0 Hit Points.

## A91: Potent Spellcasting adds to a cantrip's own damage, not to a weapon attack the cantrip changes

**Assumption:** Potent Spellcasting (Blessed Strikes or Elemental Fury) adds the Wisdom modifier only to damage rolls made by a cantrip itself when cast through that class's spellcasting, not to weapon attacks modified by a cantrip such as Shillelagh.

**Rules basis / gap:** `classes.md`, "Level 7: Blessed Strikes" and "Level 7: Elemental Fury" add Wisdom to damage dealt with any Cleric or Druid cantrip, while `spells.md`, "Shillelagh" modifies "melee attacks using that weapon" without saying whether that damage counts as cantrip damage. The model treats it as weapon damage.

## A92: Improved Blessed Strikes grants its Temporary Hit Points once per cast, and only for damage above 0

**Assumption:** Improved Blessed Strikes (Potent Spellcasting) grants its Temporary Hit Points at most once per cantrip cast regardless of how many creatures take damage, and grants nothing when the cast deals no damage above 0 to any creature.

**Rules basis / gap:** `classes.md`, "Level 14: Improved Blessed Strikes" triggers when a Cleric cantrip deals damage to a creature, without specifying multi-target casts (such as Word of Radiance) or 0-damage outcomes. The model grants once per cast and requires positive damage.

## A94: Empowered Spell and Seeking Spell don't count toward the Metamagic options per spell

**Assumption:** Empowered Spell and Seeking Spell do not count against the per-spell Metamagic limit (1 normally, or 2 while Sorcery Incarnate's Innate Sorcery is active). Both can be added on top of that limit, allowing up to 3 options normally or 4 while Innate Sorcery is active.

**Rules basis / gap:** `classes.md`, "Level 2: Metamagic", "Empowered Spell", "Seeking Spell", and "Level 7: Sorcery Incarnate" allow adding Empowered or Seeking Spell even after another Metamagic option, without stating whether both apply together or above the raised Innate Sorcery cap. The model applies each exception independently at any limit.

## A95: Elemental Affinity's modifier goes on any one damage roll of a casting, after Transmuted Spell

**Assumption:** Elemental Affinity's Charisma modifier can be added to any one damage roll of a spell's casting that deals the chosen damage type at resolution—including after Transmuted Spell changes the type, on a Readied spell when released, or on later-turn, persistent-area, Spiritual Weapon, condition start-of-turn (such as Ensnaring Strike), triggered Glyph of Warding explosive-rune (using the type chosen at cast), or touched-creature-exhaled (such as Dragon's Breath) rolls—but once any roll of that casting uses the modifier, none of its other rolls offers it. Extra spell damage riding a weapon or spell attack counts as a damage roll of that rider's casting: a single attack can carry multiple castings' rolls each offering its own casting's modifier (and multi-ray spell attacks offer an Emanation rider's modifier until one ray takes it), while a spell making the weapon attack (such as True Strike) does not claim other spells' rider rolls. Empowered Evocation's Intelligence modifier follows the same casting-level roll rules with its own separate once-per-casting use (excluding non-Evocation spells such as Glyph of Warding).

**Rules basis / gap:** `classes.md`, "Level 6: Elemental Affinity", "Transmuted Spell", and "Level 10: Empowered Evocation" refer to "one damage roll of that spell" without stating whether a transmuted type counts or whether later-turn and rider damage rolls qualify. The model scopes the once-per-spell modifier to the casting as a whole using the damage type actually dealt at that roll.

## A114: Phantasmal Killer's "Psychic damage again" is a new full roll of the casting's dice

**Assumption:** Failing Phantasmal Killer's end-of-turn saving throw deals a fresh full roll of the casting's damage dice (4d10 plus 1d10 per slot level above 4)—neither halved nor reusing the initial cast's rolled total—ordered alongside other end-of-turn effects (such as Monk Self-Restoration) as a single save-plus-damage effect. Overlapping castings on one target compare potency via A107 (twice average damage, ties broken by most recent); only the dominant casting prompts an end-of-turn save and recurring damage, while suppressed castings stay stored and resume later (a successful save against the dominant casting does not trigger a suppressed casting's save or damage in that same turn-end occurrence).

**Rules basis / gap:** `spells.md`, "Phantasmal Killer" states the target "takes the Psychic damage again" without clarifying whether that repeats the dice or the initial rolled total, and `spells.md`, "Combining Spell Effects" leaves overlapping turn-end save handoff unspecified. The model rolls the casting's dice anew and suppresses secondary castings until the dominant casting ends.

## A130: When Bestow Curse adds its 1d8 Necrotic damage, and what changes it

**Assumption:** Bestow Curse's extra 1d8 Necrotic damage joins the triggering damage for Concentration saves and Death Saving Throw failures, subject to these rules:

- Rolled once per damage roll that damages the target (Magic Missile's shared roll adds one d8; separate rolls such as Ice Knife's attack and burst or Acid Arrow's hit and later damage each add one).
- Applies only if the rest of the damage exceeds 0 after Immunity and Resistance, and only if the curse has not already ended; a missed spell attack that still deals damage triggers it, whereas a missed weapon attack does not (even with Graze).
- Doubled on a Critical Hit; never halved by a successful saving throw against another spell.
- Attributed to the spell's caster regardless of delivery (for example, Dragon's Breath's exhalation checks only the caster's curses, not the exhaling creature's).
- Excluded from Chromatic Orb's d8 leap-matching check.

**Rules basis / gap:** `spells.md`, "Bestow Curse" adds 1d8 Necrotic when you deal damage with an attack roll or spell, while `playing-the-game.md`, "Critical Hits" doubles all attack damage dice and `equipment.md`, "Graze" limits Graze increases to Ability Modifier changes. The SRD does not settle per-roll frequency, save halving, or damaging misses; the model attaches the d8 to each damaging roll, counts damaging spell misses as spell damage, and excludes weapon misses.

## A132: A Chromatic Orb that hits a Mirror Image duplicate doesn't leap

**Assumption:** When a Mirror Image duplicate intercepts a Chromatic Orb hit, no damage is rolled, so the orb cannot leap and the spell ends as on a miss.

**Rules basis / gap:** `spells.md`, "Mirror Image" destroys the hit duplicate while duplicates "ignore all other damage and effects," and `spells.md`, "Chromatic Orb" leaps when two or more damage d8s match. Because the SRD does not say whether damage is still rolled against a duplicate solely to test a leap, the model skips the damage roll as with other attacks.

**Implementation limit:** Provisional ruling tracked by `#1082` (must not be presented as settled RAW); the operator prefers rolling the damage dice to determine a possible leap even though the duplicate takes no damage.

## A174: What a creature in Gaseous Form can still do, and how its Speed changes

**Assumption:** While Gaseous Form makes a creature a misty cloud, the model stops only what the text names:

- **Forbidden:** it can't cast a spell, make an attack of any kind (a grapple, a shove, a Breath Weapon in place of an attack), or draw, stow, pick up, drop or use an object. The same holds for Reactions: it makes no Opportunity Attack and casts no Counterspell or Shield. It drops nothing for Command or Fear, and because Heat Metal can't make it drop the object, a failed save gives it the Disadvantage at once.
- **Still allowed:** its other actions stay, such as Dash, Disengage, Dodge, Help, Hide, Ready, Search, Wild Shape and Magic actions that aren't spells. So do the later effects of spells cast before, such as moving a Moonbeam, unless they make an attack or use an object the spell put in its hand. A spell it had readied is already cast, so it can release it, unless the release makes an attack. What it wears keeps working, and a creature it was grappling stays grappled until it lets go.
- **Speed:** it moves only by its Fly Speed of 10 feet, so no part of its path climbs, swims, crawls or jumps, and rules that ask whether its Speed is 0, as Dodge does, look at that. What changes its Speed for a time changes the 10 feet: Haste makes it 20, Slow 5 and a grapple 0. What changes its Speed all the time doesn't: a Monk's Unarmored Movement adds nothing, and Heavy armor it isn't strong enough for takes nothing off.
- **Shape-shift:** the misty form lies over any other form the creature has when it takes it, such as a Wild Shape or the Beast that Polymorph made. Whichever ends first leaves the other. A later Polymorph is no misty form, and ends every misty form (A221). An effect that returns the creature to its true form (Moonbeam) ends both, and a creature that can't shape-shift can't be a target. Dispel Magic on one of several targets ends the form on that creature only. Twinned Spell raises the level it counts as, so a level 3 slot's Dispel Magic needs a check against a Twinned casting from a level 3 slot (DC 14). When two castings hold a creature in the form, its Magic action ends the later one, and it stays misty until the other ends too.
- **At 0 Hit Points:** the text ends the form on a creature that "drops to 0 Hit Points", so one that is at 0 Hit Points already can take it, from a casting or a potion, and keeps it while it is dying or Stable. The table says whether such a creature is willing or swallows the potion. If it dies, it is in its true form.
- **From a potion:** a Potion of Gaseous Form gives the same form without Concentration. Its Bonus Action takes the place of the spell's Magic action, so each ends only a form of its own kind. This form also ends at 0 Hit Points and by Moonbeam, and a creature that can't shape-shift can't take the potion. Dispel Magic doesn't end it (A123).
- **The table's:** whether the creature fits through an opening, that it can't pass through a liquid's surface, that it can't talk, and where it ends up when the form ends in another creature's space. The model doesn't know which class features present a Holy Symbol, such as Turn Undead and Abjure Foes, so it still offers them, and the table turns them down.

**Rules basis / gap:** `spells.md`, "Gaseous Form" says the target "shape-shifts, along with everything it's wearing and carrying, into a misty cloud", and "can't talk or manipulate objects, and any objects it was carrying or holding can't be dropped, used, or otherwise interacted with. Finally, the target can't attack or cast spells." It doesn't say whether worn items count as used, whether an earlier spell's later effects count as casting, or what becomes of a grapple. `rules-glossary.md`, "Changes to Your Speeds" says that an effect that changes your Speed "for a time" changes any special speed "by an equal amount for the same duration". `spells.md`, "Moonbeam" says that a shape-shifted creature "reverts to its true form and can't shape-shift until it leaves the Cylinder." `classes.md`, "Twinned Spell" increases "the spell's effective level by 1", and `spells.md`, "Dispel Magic" asks for "DC 10 plus that spell's level" without saying which level that is. `rules-glossary.md`, "Shape-Shifting" says "You revert to your true form if you die." `magic-items.md`, "Potion of Gaseous Form": "you gain the effect of the _Gaseous Form_ spell for 1 hour (no Concentration required) or until you end the effect as a Bonus Action." It doesn't say whether the Magic action still works too, or what the potion does to a creature that can't shape-shift. The text doesn't say either what a creature in one form is while a second one lasts.

## A175: What a Resilient Sphere stops, and what it leaves alone

**Assumption:** While Resilient Sphere encloses a creature, nothing gets from it to another creature or back:

- That covers attacks, spells, features (Help, Bardic Inspiration, Lay On Hands, orders to a companion), areas, auras, holds and Reactions such as an Opportunity Attack, Counterspell or Hellish Rebuke. Warding Bond's damage isn't shared through it. A grapple or an attachment across it ends when it appears.
- The sphere doesn't block sight, so a Search finds a hidden creature through it. What the creature does to itself works, and so do effects that were already on it.
- An area the enclosed creature had left outside goes on, and still affects creatures there, but the creature can't move it or turn it. Silence, like any other area, has no effect on a creature in the sphere. What comes from the creature itself, an Emanation or Gust of Wind's Line, stays inside with it.
- An enclosed creature can't cast a spell that leaves an area in place, such as Web. Its point of origin would be inside the sphere, where the area affects nobody else. Light passes the barrier as sight does, so it can cast Daylight, from a point or an object in the sphere with it.
- Antimagic Field doesn't reach a creature through the sphere, from either side. The table decides whether it suppresses the sphere itself. A spell that it stored in a Glyph of Warding outside still reaches the creature that sets it off.
- The sphere fits the one creature, which doesn't move in it. It can stand up, and it can take an action to roll the sphere up to half its Speed. The roll isn't the creature's own movement: it spends none, provokes no Opportunity Attacks, and is as long when the creature is Prone or the ground is Difficult Terrain.
- Teleporting takes the creature out. The sphere then holds nobody, so the spell and its Concentration end. A second sphere on the same creature, which only the creature itself can cast, takes the place of the first, which doesn't come back.
- Dispel Magic from outside can target the sphere, but not the creature or another effect on it.
- A willing creature needs no save, and the caster can enclose itself.
- The table decides what happens with objects, whether enclosed, attacked in the sphere or outside it, and with anybody who picks the sphere up and moves it.

**Rules basis / gap:** `spells.md`, "Resilient Sphere" lets nothing pass through the barrier, "not physical objects, energy, or other spell effects", and stops damage in both directions. It doesn't say what becomes of a hold across the barrier, of the spell once the creature is gone, or whether features without damage pass. The model reads "nothing" broadly. "Nor can a creature inside the sphere damage anything outside it" is read of what the creature does from inside, not of an area that was outside already. `rules-glossary.md`, "Area of Effect" puts the point of origin on the near side of an obstruction. A feature that needs only an event near the creature, such as Dark One's Blessing, still works, since nothing passes from one to the other. Teleportation doesn't pass through the space between, so the barrier doesn't stop it.

## A172: Dimension Door's blocked arrival is one damage roll, and the table says when an arrival is blocked

**Assumption:** When Dimension Door's caster or the creature it brings would arrive in a blocked space, the 4d6 Force damage is rolled once, and both take that roll. Neither moves, and the action and the Spell Slot are spent. Each answers for itself what the damage asks, such as a Concentration save. The caster is the source of its companion's damage, so the companion can react to it (Retaliation, Hellish Rebuke). The battle asks the caster, whose turn it is, which of the two is damaged first, and the second is damaged on what the first damage left. The order can matter when the first damage ends an effect that protects the other: a caster with 6 Hit Points whose Warding Bond is on its companion drops to 0 from its own 10 damage, so the companion takes 10, but takes 5 if it is damaged first. Damage that a Warding Bond passes on follows the damage it shares, as part of it.

The table answers what the battle can't know: the destination, whether the companion is willing, how far each of them is from the caster and from the destination, and whether the arrival is clear or blocked. The battle refuses a destination past 500 feet, a companion farther than 5 feet at either end, a dead one, one inside an Antimagic Field, and one that a grapple keeps from teleporting (A158). It refuses a destination 0 feet away, which is no teleportation, and a clear arrival of both travellers in the same space, since one would block the other. It also refuses the whole teleport when either traveller would cross the edge of an Antimagic Field. Any other grapple that the teleport takes out of its range is the table's to end, with Release Grapple, because the battle doesn't know the new distance.

**Rules basis / gap:** `spells.md`, "Dimension Door": "If you, the other creature, or both would arrive in a space occupied by a creature or completely filled by one or more objects, you and any creature traveling with you each take 4d6 Force damage, and the teleportation fails." It doesn't say whether "each take" is one roll or two. `playing-the-game.md`, "Damage against Multiple Targets" rolls once for an effect that makes several targets save at the same time. This damage has no save, but it lands on both at once in the same way. `rules-glossary.md`, "Simultaneous Effects" gives the order to the person whose turn it is: the caster, because the battle doesn't let the spell be readied. If it did, the choice would go to the player whose turn it is when the spell is released. `spells.md`, "Antimagic Field": spells "can't target or otherwise affect anything inside it", and "no one can teleport into or out of it". `rules-glossary.md`, "Grappling": the condition ends "if the distance between the Grappled target and the grappler exceeds the grapple's range."

## A179: A Chromatic Orb doesn't have to leap to its caster

**Assumption:** When Chromatic Orb's dice allow a leap and no eligible creature other than the caster is within 30 feet of the last target without Total Cover (excluding creatures already targeted by this casting), the spell ends after dealing its damage; the caster may still choose itself, but is not forced to.

**Rules basis / gap:** `spells.md`, "Chromatic Orb" leaps to "a different target of your choice within 30 feet" without stating what happens when only the caster or no target is present. Because the target is the caster's choice, the model does not force self-targeting.

## A180: A ray aimed at a familiar that is gone is lost

**Assumption:** Scorching Ray and Eldritch Blast name all ray or beam targets before the first Attack Roll; if an earlier ray drops a creature that disappears at 0 Hit Points (such as a Find Familiar, Find Steed, or Giant Insect), later rays aimed at it are lost without a roll, whereas a creature staying in place at 0 Hit Points can still be hit. If Ice Knife's hit makes such a target disappear, the shard still explodes at its former space: creatures within 5 feet make the save, while the disappeared target does not.

**Rules basis / gap:** `spells.md`, "Scorching Ray", "Eldritch Blast", "Find Familiar", and "Ice Knife" do not say whether multi-ray targets are declared together or sequentially, nor how a disappearing target affects remaining rays or Ice Knife's explosion. The model declares targets up front and resolves Ice Knife's burst at the vanished target's location.

## A207: When and how a phantasm deals its damage

**Assumption:** The caster can have a dangerous phantasm of Phantasmal Force deal its 2d8 Psychic damage once on each of the caster's own turns, including the turn of the casting; it takes no action and is optional. The table says whether the phantasm is a dangerous creature or a hazard and how far the target is from it (0 feet inside its area). When the table answers that the phantasm is harmless or too far away, the engine refuses the answer, as it does for a spell target out of range, and the caster can drop the attempt without spending the turn's damage. The caster is the source of the damage, so the target can answer it with Hellish Rebuke. Two castings on one creature don't add up: only the most recent phantasm deals damage and can be studied, and the earlier one applies again once the later spell ends. A target in an Antimagic Field doesn't perceive the phantasm, so it takes no damage and has nothing to study.

**Rules basis / gap:** `spells.md`, "Phantasmal Force": "On each of your turns, such a phantasm can deal 2d8 Psychic damage to the target if it is in the phantasm's area or within 5 feet of the phantasm." The text names no action for it and doesn't leave out the turn of the casting, so the model asks for none and allows that turn. "Combining Spell Effects" lets the most recent of equally potent castings apply; every casting deals the same damage, so the model counts them as equally potent even when the casters' save DCs differ.

## A218: The table shows Major Image, and says whom physical interaction reveals it to

**Assumption:** Battle owns the casting of Major Image, how long the image lasts, the caster's Magic action to move it, and which creatures see through it. The table owns the rest: what the image shows, whether it fits in the 20-foot Cube, where it is, and what a creature that takes it for real does. Battle never decides that a creature believes the image.

- **Distances:** at the casting the table gives the caster's view of the spot, which must be in sight, within 120 feet and not behind Total Cover. For a move it gives the distance from the caster to the image and to its new spot. Each must be within 120 feet. The new spot need not be one that the caster sees, and battle doesn't ask about cover there.
- **Seeing through it:** each creature discerns each image on its own, and keeps seeing through it as long as the image lasts, also after it moves. The image stays real to the others. A creature that succeeds on the Study check tells nobody else by it.
- **Physical interaction:** the table reports the creatures to which it reveals the image, on any creature's turn and at no cost: those that touched the image, and those that saw something pass through it. The caster always knows what it made, so it has nothing to study.
- **Senses:** to a creature with Truesight a visual illusion is transparent, within the range of that sense. Battle owns no positions, so the table reports such a creature in the same way once its Truesight reaches the image. Battle offers the Study action to every other creature that isn't known to see through the image. The table decides whether a creature that can't perceive it has anything to examine.
- **Several images:** from a level 4 or higher Spell Slot an image needs no Concentration, so one caster can have several, each with its own name.
- **Antimagic Field:** a caster in the aura can't move its image. The table decides what is seen of an image inside the aura.

**Rules basis / gap:** `spells.md`, "Major Image": "The image appears at a spot that you can see within range", "cause the image to move to any other spot within range", which asks for no sight, the clear path that the casting needs is in `spells.md`, "Targets" ("A Clear Path to the Target"). `rules-glossary.md`, "Truesight": "Visual illusions appear transparent to you". "Physical interaction with the image reveals it to be an illusion, for things can pass through it" and "If a creature discerns the illusion for what it is, the creature can see through the image". The text doesn't say to whom physical interaction reveals the image: only to the creature that touches it, or to everyone who sees that. The table answers by naming the creatures.

### Magic Items, Potions, and Wands

## A117: A magic item that sets an ability score lends it, and Hit Points follow

**Assumption:** An Amulet of Health, Gauntlets of Ogre Power, or Headband of Intellect lends its wearer a score of 19 while worn, with these rules:

- Level-gain records and prerequisites (multiclassing, feats, per-level Constitution modifiers) read the character's own score; everything else reads the item-set score.
- Hit Point Maximum changes with Constitution for every level attained: donning the amulet raises Hit Point Maximum without healing; removing it lowers Hit Point Maximum and clamps current Hit Points to it (preserving any maximum drain, and killing a creature whose Hit Point Maximum reaches 0).
- In Wild Shape, a worn ability-setting item sets the form's Strength or Constitution for D20 Tests and worn-weapon attacks, but not Stat Block printed attack and damage bonuses (A135); a merged item sets nothing while the character keeps their Hit Point Maximum.

**Rules basis / gap:** `magic-items.md`, "Amulet of Health", `rules-glossary.md`, "Hit Points", `playing-the-game.md`, "Hit Point Maximum of 0", `character-creation.md`, "Gaining a Level", and `classes.md`, "Level 2: Wild Shape" do not clarify whether borrowed scores satisfy prerequisites, whether raising Hit Point Maximum heals, or how a merged amulet interacts with Wild Shape's retained Hit Points.

**Implementation limit:** Because Battle computes attack bonuses, Spell Save DCs, resource capacities, and Hit Point Maximum at battle start, it does not allow dropping an ability-setting item when entering Wild Shape (it must merge or remain worn), and a merged Headband of Intellect keeps its battle-start Spell Save DC and spell attack bonus.

## A123: A potion's spell effect combines like a casting, and the table mixes potions

**Assumption:** A potion granting a spell's effect (Heroism for Bless, Speed for Haste, Growth or Diminution for Enlarge/Reduce, Gaseous Form) counts as a casting of that spell for same-spell combining, with no caster, no Concentration, and the potion's own duration. What a potion gives, a Potion of Poison's condition included, goes on when whoever administered it leaves the battle. For Enlarge/Reduce, drinking a potion replaces and ends an active concentrated casting (A49), while a later casting or potion applies over the potion without ending its duration; for Haste plus Potion of Speed, Haste's lethargy still triggers if the spell ends first. A creature under both a Potion and a casting of Gaseous Form stays misty until both have ended (A174). The potion is no spell in any other way: Dispel Magic ends an ongoing spell, so it doesn't end what a potion gave. Drinking multiple potions applies each effect as written (Potion Miscibility is left to the table), and the GM fixes a Potion of Resistance's damage type when acquired rather than when drunk.

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" does not say whether item-granted spell effects combine with castings; `spells.md`, "Dispel Magic" ends "any ongoing spell of level 3 or lower on the target", and a potion gives "the effect" of a spell that nobody cast, with no level to compare; `magic-items.md`, "Potion of Speed" omits lethargy only for its own effect, "Potions" leaves Potion Miscibility to the table, "Spells Cast from Items" says that potions "bypass the casting of a spell and confer the spell's effects with its usual duration", which names no caster for the effect to depend on, and "Potion of Resistance" leaves timing of the GM's damage-type choice unspecified.

## A125: One magic item on two kinds of base item counts as two copies of it

**Assumption:** A character attuned to a magic item cannot simultaneously attune to another instance of the same magic item on a different base item (such as a Defender Longsword and a Defender Greatsword). When a character holds multiple copies with one attuned, the attuned copy is prioritized in order: main hand, off hand, spare.

**Rules basis / gap:** `equipment.md`, "No More Than Three Items" forbids attuning to more than one copy of an item without addressing different base items or identifying which equal copy is attuned. Because a magic item is a single entry in `magic-items.md`, copies on different bases share its identity, and the attuned copy defaults to the one in use.

## A135: A raised Strength reaches a Stat Block's saves and skills, not its printed attacks

**Assumption:** A Potion of Giant Strength raises any drinker's Strength score if lower, updating Strength-derived checks, saving throws, Grapple/Shove DCs, and character Unarmed Strikes and weapon attacks; among multiple score-setting effects, the highest applies and a lower one resumes when it ends. Attacks using another ability keep it, while Finesse, Monk, and pact weapons (plus a Monk's Unarmed Strike and its save DC) may use Strength once it is at least as good. In a Stat Block or Wild Shape form, printed Strength saving throws and skill modifiers increase by the Strength modifier delta, while printed attack/damage bonuses and save DCs remain as printed (the table adjusts them if desired).

**Rules basis / gap:** `magic-items.md`, "Potion of Giant Strength", `equipment.md`, "Finesse", and `classes.md`, Monk ("Dexterous Attacks") do not state how a score override alters printed Stat Block numbers whose underlying ability is unstated (A113). The model updates only explicitly Strength-linked Stat Block saves and skills.

## A138: A Potion of Poison is damage from whoever gives it, and what outlasts a battle is the table's

**Assumption:** Swallowing a Potion of Poison deals full Poison damage first whether the saving throw succeeds or fails (so lethal damage skips the save); the save determines only the Poisoned condition. Administering the potion to another creature attributes that damage and save to the administrator (which can break effects such as Charmed), whereas self-drinking has no damaging creature; Battle offers no Reaction to this damage, and pre-consumption disguise stays with the table. Out-of-battle potion effects—Elixir of Health curing magical contagions and Potion of Vitality's 24-hour maximum Hit Point Die recovery on Short Rests—are applied by the table.

**Rules basis / gap:** `magic-items.md`, "Potion of Poison", "Elixir of Health", and "Potion of Vitality" do not specify who deals the damage when one creature administers a potion to another, and the engine does not track magical contagions or 24-hour Short Rest overrides.

## A151: A spell that takes a wand's last charge is finished before the wand's d20 is rolled

**Assumption:** When a spell expends an item's last charge, the spell and all Reactions to it resolve completely before the item's destruction d20 is rolled, and the current turn (even another creature's) cannot end until that roll completes. Rolling a 1 destroys the item without altering the spell (a Readied spell still releases; ongoing effects continue). Until that roll the item still does what it does for its holder: a Staff of Fire protects from the Fire damage of its own last Fireball and of a Reaction to it, also if the d20 is then a 1. The roll needs no action and still occurs if the caster can no longer act or died from the spell (resolving before the next creature's turn ends if the caster's turn already ended). Spells cast from items have no components and cannot trigger Counterspell, though other triggered Reactions (such as Shield) still apply.

**Rules basis / gap:** `magic-items.md`, "Wand of Fireballs" and "Spells Cast from Items", together with `spells.md`, "Counterspell", do not state whether the last-charge d20 precedes or follows spell resolution. The model finishes the spell first and enforces the componentless Counterspell exclusion directly.

## A156: A spell from an item uses the best of its holder's spellcasting abilities

**Assumption:** When a creature with multiple spellcasting abilities (from classes, Magic Initiate, or species traits) casts a spell from an item using its own spellcasting ability, Battle automatically chooses the highest modifier without prompting (or +0 if the creature has none). Item-specified overrides—such as a fixed save DC, Cone size, or restricted spell options—persist for the spell's full duration (for example, repeated saves against Wand of Fear stay DC 15 regardless of the holder's Spell Save DC).

**Rules basis / gap:** `magic-items.md`, "Spells Cast from Items" lets a holder with multiple spellcasting abilities choose which to use (defaulting to +0 with none), and "Wand of Fear" specifies fixed save DC and spell parameters. Because a higher modifier is never worse for these spells, the model selects it automatically and binds item overrides for the spell's duration.

## A159: A Wand of Paralysis targets any creature its holder sees, and its last charge is rolled for after the save

**Assumption:** Wand of Paralysis can target any living creature the holder sees within 60 feet—itself included—unless behind Total Cover (even transparent Total Cover). The saving throw resolves before a last-charge d20, and both take effect together: a 1 destroys the wand without ending the Paralyzed condition, which also persists for its minute if the holder leaves battle. A second failed save against the same wand restarts the 1-minute duration and ends the earlier instance; two different wands track separate 1-minute durations. The ray is magical but not a spell, so Magic Resistance applies to initial and repeated saves while Counterspell does not.

**Rules basis / gap:** `magic-items.md`, "Wand of Paralysis" and `playing-the-game.md`, "Cover" do not state whether the save precedes the last-charge roll or how repeated hits from the same wand overlap. The model resolves the save first, restarts same-wand paralysis, and keeps separate wands independent.

## A169: Beads thrown from a Necklace of Fireballs detonate together, and nobody casts a spell

**Assumption:** The wearer throws one or more beads with one Magic action, all to the same point, and they detonate as one Fireball. The detonation is an effect of the item. Counterspell doesn't answer it, it needs no components or free hand, and it isn't a spell its wearer has cast. It is magical, so Magic Resistance applies to the save and it doesn't reach into an Antimagic Field.

The necklace must be worn. In a Wild Shape form that means that the form wears it, and the form's limbs must be able to handle objects. The table says both as the form is taken. A bead that was thrown never returns, and a necklace without beads stays with its owner and does nothing. A bead whose point is inside an Antimagic Field is spent and does nothing: the table reports nobody in the area. The detonation doesn't pass the barrier of Resilient Sphere, in or out, and a creature in Gaseous Form can't throw a bead (A174 and A175).

Every creature in the area takes its damage at once. What each one takes is worked out before any of them takes it, so a protection that one creature's Concentration gives another still counts for this detonation. The creatures then answer for their own damage in the order the table names them.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Necklace of Fireballs": "You can take a Magic action to detach a bead and throw it up to 60 feet away. When it reaches the end of its trajectory, the bead detonates as a level 3 _Fireball_ (save DC 15)." "You can hurl multiple beads, or even the whole necklace, at one time." It doesn't say whether the wearer casts the spell, where several beads land, or what becomes of an empty necklace. `.references/srd-5.2.1/classes.md`, "Wild Shape": "Your ability to handle objects is determined by the form's limbs rather than your own" and "Worn equipment functions as normal". `.references/srd-5.2.1/spells.md`, "Antimagic Field": "Magical properties of magic items don't work inside the aura or on anything inside it." `.references/srd-5.2.1/playing-the-game.md`, "Damage against Multiple Targets": "roll the damage once for all the targets".

## A170: A Javelin of Lightning becomes a bolt in the place of one attack of the Attack action

**Assumption:** The bolt is a throw that forgoes its attack roll, so it takes the place of one attack of the Attack action. It is a magical effect of the weapon, not a spell or an attack roll: nothing that answers a hit or a miss applies, Counterspell doesn't answer it, Magic Resistance applies to the save, and it doesn't reach into an Antimagic Field.

The target can be a creature, an object or a location, as for any ranged attack. The table picks it within 120 feet and says which creatures are in the Line, a target creature included. There can be none: the throw then rolls no damage, but it costs the same attack, the bolt is spent, and the weapon is back in hand. The same goes for a bolt that reaches none of the creatures there, because of an Antimagic Field or the barrier of Resilient Sphere. The 120 feet replace the Javelin's normal and long range, and nothing gives the bolt Disadvantage.

A javelin that is stowed can be drawn for the throw, as for any Thrown weapon, if a hand is free for it. The weapon ends in that hand, never on the ground. The attack it replaces then allows one weapon to be equipped or stowed after it. A Wild Shape form throws a bolt only with a weapon that it wields.

A bolt isn't offered for an attack outside the Attack action: a Reaction, a Bonus Action attack, or the extra attack of the Light property. It doesn't pass the barrier of Resilient Sphere, in or out, and a creature in Gaseous Form can't throw it (A174 and A175).

Lightning or Piercing is chosen with the attack, before its roll, as for every weapon with a choice of damage types. Inside an Antimagic Field, or against a target inside one, the hit deals only Piercing.

**Implementation limit:** damage to a target object stays with the table, which keeps its Hit Points. The object fails the save and takes the creatures' roll or, with no creature in the Line, 4d6 that the table rolls. Inside an Antimagic Field or past a barrier it takes nothing. A readied attack can't become a bolt. No weapon can be equipped or stowed before the bolt as part of the same attack. A javelin isn't drawn for the bolt into an off hand whose owner has no main weapon in hand, such as a caster with a wand in the other hand, though it can be thrown as an ordinary attack.

Copies of the weapon are alike, so a character who has some with the bolt left has those in hand first when a battle starts. An identified dawn gives every copy its use back.

**Rules basis / gap:** `.references/srd-5.2.1/magic-items.md`, "Javelin of Lightning": "When you throw this weapon at a target no farther than 120 feet from you, you can forgo making a ranged attack roll and instead turn the weapon into a bolt of lightning." "Immediately after dealing this damage, the weapon reappears in your hand. This property can't be used again until the next dawn." It doesn't say which throws qualify, whether the weapon must be in hand first, or whether it reappears when the bolt damages nobody. `.references/srd-5.2.1/playing-the-game.md`, "Making an Attack": "Pick a target within your attack's range: a creature, an object, or a location." The glossary's "Target" is "the creature or object targeted by an attack roll", and the item has "the target and each other creature in the Line" save, which fits a creature best. The model follows "Making an Attack", since the bolt is thrown in the place of a ranged attack. `.references/srd-5.2.1/rules-glossary.md`, "Breaking Objects": "Without ability scores, an object can't make ability checks, and it fails all saving throws." `.references/srd-5.2.1/equipment.md`, "Thrown": "If a weapon has the Thrown property, you can throw the weapon to make a ranged attack, and you can draw that weapon as part of the attack."

### Companions, Wild Shape, and Class or Species Features

## A46: An owner's Long Rest does not restore a surviving retained companion

**Assumption:** When an owner finishes a Long Rest, a surviving retained Find Familiar-like companion is unchanged (keeping its Hit Points and Temporary Hit Points), a Wild Companion familiar disappears, and a companion already disappeared at 0 Hit Points remains disappeared.

**Rules basis / gap:** `rules-glossary.md`, "Long Rest" and `playing-the-game.md`, "Temporary Hit Points" tie recovery and Temporary Hit Point expiry to the resting creature, while `classes.md`, "Level 2: Wild Companion" explicitly dismisses that familiar on its Druid's Long Rest. Because the SRD does not include ordinary familiars in their owner's Long Rest, retained companions stay unchanged.

## A47: Recasting a retained companion preserves its identity and carries Hit Points

**Assumption:** Recasting Find Familiar while a familiar exists changes its form rather than creating a new identity. A temporarily dismissed familiar adopts the new form in its pocket dimension and still requires the separate Magic action to recall. A living or dismissed familiar carries its Hit Points (clamped to the new form's Hit Point Maximum) and keeps its Temporary Hit Points; a familiar disappeared at 0 Hit Points reappears with the new form's full Hit Points and no Temporary Hit Points. The casting route supplies the companion's protocol; recasting or reappearing during an encounter carries over Reaction availability and does not start the familiar's next turn.

**Rules basis / gap:** `spells.md`, "Find Familiar" and `classes.md`, "Level 2: Wild Companion" define single-familiar form changes, reappearance from 0 Hit Points, and the Fey Wild Companion route, but are silent on dismissed form-change location, Hit Point / Temporary Hit Point carry-over, Reaction carry-over, and protocol persistence. Those carry-over details are explicit model choices.

## A76: A size an ongoing feature sets comes before a spell's size change

**Assumption:** An ongoing feature that sets a creature's Size (such as Goliath's Large Form) replaces base Size first, and any relative size-changing spell (such as Enlarge/Reduce) applies on top of that set Size (making an enlarged Large Form Goliath Huge, or a reduced one Medium). When the feature ends, the spell applies to the creature's base Size again; space-sufficiency checks evaluate the resulting Size.

**Rules basis / gap:** `character-origins.md`, "Goliath" ("Large Form") sets Size to Large while `spells.md`, "Enlarge/Reduce" shifts Size by one category, with no ordering rule in the SRD. Applying relative shifts after absolute setters preserves both effects instead of letting the setter cancel the spell.

## A77: A Wild Shape form ends a species trait's ongoing feature

**Assumption:** Assuming a Wild Shape form ends any active ongoing feature started by a species trait (such as Goliath's Large Form, ending its Size, Speed bonus, and Advantage) rather than pausing it, and species traits cannot be activated while in Wild Shape. Ongoing features started by class features (such as Rage) are unaffected.

**Rules basis / gap:** `classes.md`, "Level 2: Wild Shape" ("Game Statistics") retains class features, languages, and feats but not species traits, without settling an already-running species trait effect. The model ends it on transformation so reverting does not restore it.

## A93: Wild Resurgence's level 1 Spell Slot is an extra slot that vanishes on a Long Rest

**Assumption:** Expending a Wild Shape use via Wild Resurgence creates an extra level 1 Spell Slot above the Druid's ordinary maximum—even when no level 1 slot is expended—and that created slot vanishes when the Druid finishes a Long Rest.

**Rules basis / gap:** `classes.md`, "Level 5: Wild Resurgence" says "give yourself a level 1 spell slot" (rather than "regain" an expended one) without stating when the slot expires. Paralleling `spells.md`, "Spell Slots" and `classes.md`, "Level 2: Font of Magic", the model creates an extra slot that vanishes on a Long Rest.

## A103: A character makes Wild Resurgence's Spell Slot exchange only while it can act

**Assumption:** In battle, Wild Resurgence's Spell-Slot-for-Wild-Shape exchange is offered only on the character's own turn while not Incapacitated (including Unconscious), and remains available under Command's Halt since it is neither a move nor an action—matching A65's grip-change timing.

**Rules basis / gap:** `classes.md`, "Level 5: Wild Resurgence" requires no action, and `rules-glossary.md`, "Incapacitated [Condition]" forbids only actions, Bonus Actions, and Reactions, leaving silent whether an unable-to-act creature can take no-action choices. The model restricts it to an active own turn, parallel to A65.

## A140: A multiclass character's Paladin and Ranger levels round up class by class

**Assumption:** For the Multiclass Spellcaster table, Paladin and Ranger levels are each halved and rounded up independently before summing (so Paladin 1 / Ranger 1 counts as level 2, and Paladin 3 / Ranger 5 counts as level 5).

**Rules basis / gap:** `character-creation.md`, "Multiclassing" ("Spellcasting") adds "Half your levels (round up) in the Paladin and Ranger classes" without stating whether the classes are summed before or after rounding (which differs when both are odd). Rounding per class matches each class's single-class slot progression.

## A149: One choice gives the Half-Dragon its Resistance and its Claw's damage

**Assumption:** The GM chooses a Half-Dragon's Draconic Origin damage type once before battle starts (from the trait's listed types; battle rejects an open or unlisted choice), fixing both its Resistance and its Claw's 2d6 damage type for the battle. A Dragon Turtle's Bite needs no table choice because Battle never grants underwater Fire Resistance; any host adding underwater Fire Resistance must exempt damage marked as unaffected by being underwater.

**Rules basis / gap:** `monsters-A-Z.md`, "Half-Dragon" (Draconic Origin) leaves timing of the GM's choice unspecified, and `playing-the-game.md`, "Underwater Combat" grants Fire Resistance underwater while the Dragon Turtle's Stat Block explicitly exempts its Bite.

## A178: A limited use spent outside a battle keeps only its Temporary Hit Points

**Assumption:** Outside battle, the Character Sheet can spend one use of a limited-use self Bonus Action feature whose ongoing effects the table tracks (Rage, Innate Sorcery, Adrenaline Rush, Draconic Flight, Large Form, and Stonecunning), keeping the use spent until its restoring rest and refusing illegal spends (none left, Heavy armor for Rage, Incapacitated, or 0 Hit Points). Among benefits, the sheet keeps only Temporary Hit Points (taking the higher of old and new amounts); all other benefits (Resistances, Speeds, Size, senses, Advantage, Adrenaline Rush's Dash) belong to the table and do not carry into a later battle.

**Rules basis / gap:** `classes.md`, "Level 1: Rage" and "Level 1: Innate Sorcery", `character-origins.md`, "Draconic Flight", "Large Form", "Adrenaline Rush", and "Stonecunning", `rules-glossary.md`, "Incapacitated", and `playing-the-game.md`, "They Don't Stack" allow using these features outside combat without needing a battle, while the sheet has no out-of-battle timed-effect store and keeps the higher Temporary Hit Points.

**Implementation limit:** The sheet does not yet support features with a target, saving throw, transformation, or healing (such as Breath Weapon, Wild Shape, or Second Wind); refuses Sorcery Incarnate's 2-Sorcery-Point Innate Sorcery fallback (`classes.md`, "Level 7: Sorcery Incarnate", deferring to battle); does not remove Charmed or Frightened for Mindless Rage (`classes.md`, "Level 6: Mindless Rage", left to the table); leaves an in-progress Find Familiar Ritual on the sheet despite Rage ending Concentration; and does not check space sufficiency for Large Form.

## A182: A Wild Shape form's readied attack can't be released once the form has ended

**Assumption:** A Druid who readies an attack of its Wild Shape form can release that attack only while still in the form; if the form ends first, the trigger offers no release (not even substituting the Druid's own Unarmed Strike) and the Reaction stays unspent.

**Rules basis / gap:** `rules-glossary.md`, "Ready" holds a chosen action for a trigger and `classes.md`, "Level 2: Wild Shape" replaces game statistics with the Beast's stat block without saying whether a readied Unarmed Strike converts to the Druid's own upon reversion. Because Battle readies a specific attack with its own bonus and damage, ending the form invalidates the readied attack.

## A188: Divine Spark asks for the effect and damage type before the roll, and doesn't check the Holy Symbol

**Assumption:** Divine Spark asks first whether it restores Hit Points, deals Necrotic damage or deals Radiant damage, then for the target, then for the roll. A Cleric with a Wisdom penalty deals at least 0 damage. The battle doesn't check that the Cleric holds its Holy Symbol, as for Turn Undead; the table rules on it.

**Rules basis / gap:** `classes.md`, "Level 2: Channel Divinity" ("Divine Spark") rolls the die first, chooses between healing and a save after it, and names the damage type at the failed save. The model departs from that order. The target is fixed before the roll in either order, so it matters only to a Cleric who would heal or hurt the same creature depending on the number. `playing-the-game.md`, "Damage Rolls" allows 0 damage but not negative damage. The model doesn't track a held Holy Symbol.

## A191: Agonizing Blast adds nothing when the Charisma modifier is below 0

**Assumption:** Agonizing Blast adds the Warlock's Charisma modifier to the cantrip's damage only when the modifier is 0 or more, and asks no question. The bonus is a flat number: a Critical Hit doesn't double it, and each beam of Eldritch Blast that hits adds it once. True Strike's damage is a weapon attack's, which doesn't take the bonus yet, as with Potent Spellcasting (A91); character creation offers the invocation for True Strike and says so.

**Rules basis / gap:** `classes.md`, "Agonizing Blast" says "You can add your Charisma modifier to that spell's damage rolls." The word "can" makes it the Warlock's choice, and no Warlock chooses to lower its own damage. `spells.md`, "True Strike" makes "one attack with the weapon used in the spell's casting", and the rules don't say whether that attack's damage rolls are "that spell's damage rolls".

## A193: Repelling Blast pushes at the hit, before the beam's damage

**Assumption:** A cantrip's hit offers Repelling Blast before its damage roll. The table says where the push leaves the creature (A115), and the damage is dealt after it. A creature that something stops sooner is pushed the feet it moved; a blocked push is one where it doesn't move.

- **After the push:** Retaliation's reach sees the creature where the push left it. A Reaction with a range, such as Hellish Rebuke, still uses the distance given before the push. Chill Touch asks for no distance, so its push starts 5 feet from the caster.
- **Later beams:** all beams are aimed before the first attack roll (A180), so the range and the cover of a later beam at a pushed creature aren't asked again. Everything else about that beam goes by where the creature is now: Prone, the automatic Critical Hit within 5 feet of a Paralyzed or Unconscious creature, the end of a grapple, and Disadvantage for an enemy within 5 feet.
- **True Strike:** a hit with its weapon attack doesn't offer the push yet; character creation offers the invocation for True Strike and says so.

**Rules basis / gap:** `classes.md`, "Repelling Blast" says "When you hit a Large or smaller creature with that cantrip, you can push the creature up to 10 feet straight away from you." The hit and its damage happen together, and the text doesn't order the push against the damage. A spell's attack offers no order of its uses against its damage, as a weapon's does (A88), so the push comes first. The rules don't say whether a hit with True Strike's weapon is a hit "with that cantrip".

## A195: Divine Sense names the creatures, and the table says which are within 60 feet

**Assumption:** When a Paladin uses Divine Sense, the reply names each living Celestial, Fiend and Undead in the battle with its creature type, and the table says which of them, and which consecrated or desecrated places and objects, are within 60 feet. A creature that is away from the battle, such as a Banished one, isn't named. For the rest of the 10 minutes the table tells the player of creatures of these types that arrive or come within 60 feet. Using it again while it lasts spends another use, names the creatures anew and starts the 10 minutes over. Every character counts as a Humanoid, as each SRD species is.

Knowing where a creature is isn't seeing it: no sight rule changes, and an attack roll against an Invisible Fiend still has Disadvantage. The effect ends when the Paladin has the Incapacitated condition, and doesn't return when the condition ends.

**Rules basis / gap:** `classes.md`, "Level 3: Channel Divinity" ("Divine Sense") gives the location and the creature type "of any creature of those types within 60 feet of yourself" for 10 minutes or until Incapacitated. The model keeps no positions, so the distance is the table's. The rule doesn't say what a second use does while the first lasts. `rules-glossary.md`, "Dead" says that the spirit of a dead creature has left the body, so a dead creature isn't named. `playing-the-game.md`, "Unseen Attackers and Targets" asks who is seen, not whose location is known.

## A197: Lay On Hands refuses points that would do nothing

**Assumption:** Lay On Hands, in a battle and on the sheet, refuses a touch that restores more Hit Points than the creature is missing, and 5 points to end the Poisoned condition on a creature that isn't Poisoned. In a battle it also refuses to restore Hit Points to a creature that can't regain them, unless the same touch ends the Poisoned condition that prevents it, which then ends first. The sheet doesn't record that a creature can't regain Hit Points, so it doesn't refuse that. A refused touch spends nothing, and in a battle the question stays open. The touch can heal any creature, whatever its creature type, and a creature at 0 Hit Points.

**Rules basis / gap:** `classes.md`, "Level 1: Lay On Hands" restores "a number of Hit Points ... up to the maximum amount remaining in the pool" and spends 5 points "to remove the Poisoned condition from the creature". `playing-the-game.md`, "Healing" says Hit Points regained above the maximum are lost. The feature doesn't say whether points can be spent for nothing. The model refuses those answers, so a pool that replenishes only on a Long Rest isn't spent by a mistake. `rules-glossary.md`, "Simultaneous Effects" lets the player whose turn it is order the healing and the end of the condition. The text names no creature type that the touch can't heal.

## A198: A Monk in a Wild Shape form strikes with its own Unarmed Strike

**Assumption:** In a Wild Shape form, a character with Martial Arts makes its own Unarmed Strike in place of the form's. The strike keeps the damage types its features give, such as the Force of Empowered Strikes, and its attack roll uses the form's Proficiency Bonus, as the form's own attacks do. While Martial Arts applies, the strike rolls the Martial Arts die, and its attack and damage rolls use the form's Strength or Dexterity modifier, whichever is higher (Strength on a tie).

Only what the form wears or wields can stop Martial Arts. Equipment that merged with the form can't, and neither can a weapon that the form threw or dropped. When the form wears armor or a Shield, or wields a weapon that isn't a Monk weapon, the strike deals 1 plus the form's Strength modifier and there is no Bonus Action Unarmed Strike. Flurry of Blows, Stunning Strike and the Open Hand Technique still work with it.

A Monk weapon that the form wields gets the die and the better of the two modifiers in the same way. Its attack roll keeps the character's own Proficiency Bonus, as every weapon attack in a form does. The form's other attacks, such as a Bite or a Claw, aren't Monk weapons and keep the stat block's numbers.

The Monk's strike in a form counts both as an Unarmed Strike and as the Beast form's attack, so both Stunning Strike and Primal Strike can add to it. A save DC, such as that of Stunning Strike or of the strike's Shove option, keeps the character's own Proficiency Bonus. A readied Unarmed Strike or Monk weapon attack that uses Strength or Dexterity is the same attack in and out of the form: if the form starts or ends before the trigger, the attack is made with the numbers the character has then. A character without Martial Arts keeps the form's own Unarmed Strike.

**Rules basis / gap:** `classes.md`, "Level 2: Wild Shape" ("Game Statistics") replaces the character's game statistics with the Beast's stat block but keeps its class features, and keeps the character's Proficiency Bonus only for skill and saving throw proficiencies. It doesn't say which numbers a kept feature uses. "Martial Arts" lets a Monk roll its die "in place of the normal damage of your Unarmed Strike or Monk weapons" and use Dexterity "instead of your Strength modifier", so the model uses the form's two scores, and for the strike the Proficiency Bonus that the form's stat block prints. The same sentence could give the form's Proficiency Bonus to a wielded weapon and to a save DC too. Keeping the character's own there is a choice: they are the character's numbers, which its other features in a form also keep.

Wild Shape also says "Equipment that merges with the form has no effect while you're in that form". "Martial Arts" lists the Monk weapons as Simple Melee weapons and Martial Melee weapons that have the Light property; a Beast's natural attack is neither. Its condition on armor, a Shield and other weapons covers its own benefits. Flurry of Blows gives "two Unarmed Strikes as a Bonus Action", and Stunning Strike asks for a hit "with a Monk weapon or an Unarmed Strike"; neither repeats the condition. "Elemental Fury" ("Primal Strike") names "a weapon or a Beast form's attack in Wild Shape", and the body that makes the Monk's strike is the Beast's. A182 still holds for the form's own attacks.

## A189: Choose rest-gated feature state when the feature is gained

**Assumption:** When a feature gained at a level lets its owner choose something whenever they finish a rest, the first choice is made when the feature is gained. Later choices follow the feature's own rest rule. Gaining a level restores no Hit Points, Hit Point Dice, spell slots, Sorcery Points, or limited uses.

**Rules basis / gap:** SRD 5.2.1 `classes.md`, "Fiendish Resilience", allows the choice whenever its owner finishes a Short or Long Rest. `classes.md`, "Circle of the Land Spells", allows the land choice whenever its owner finishes a Long Rest. The Gaining a Level section of `character-creation.md` does not prescribe a rest. The project owner's ruling of 24 December 2026 supplies the initial choice without treating level gain as a rest. Wild Shape forms are choices of the new level itself, not rest-gated choices.

## A211: The table judges a Suggestion and says when it is done

**Assumption:** Battle owns Suggestion's target, save, Charmed condition, Concentration and ends. The table says with the target that the caster sees it within range, and that it hears and understands the caster. Without those answers, or when the target is Deafened, Battle refuses the target before the cast, and the Spell Slot stays unspent. A Suggestion stored in a Glyph of Warding asks the same when it is released. The table also judges whether the words are at most 25, sound achievable and involve no obvious damage, and how the Charmed creature pursues them: Battle keeps no text and doesn't restrict the creature's turns. The table reports the activity completed on any creature's turn, at no cost. The spell and the caster's Concentration end when the target succeeds on its save, can't be Charmed, takes damage from the caster or an ally, or completes the activity. The spell also ends with the caster's Concentration, after 8 hours, or when Dispel Magic ends it.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Suggestion": "to one creature you can see within range that can hear and understand you", "for the duration or until you or your allies deal damage to the target" and "the spell ends for the target upon completing it". The text doesn't say that Concentration ends with the spell's only target. The model ends it, since there is nothing left to concentrate on. "Invalid Targets" in the same file says that when a spell is cast on someone it can't affect, "nothing happens to that target, but if you used a spell slot to cast the spell, the slot is still expended", and that the target may appear "to have succeeded on its saving throw". Battle doesn't play that for a creature that can't be seen, or can't hear or understand: it asks for a legal target, as it does for every spell's range and sight. A table that wants the wasted slot spends it itself.

## A212: Dispel Magic ends a charm on the target it names, not on the spell's other targets

**Assumption:** Charm Person and Charm Monster can charm several creatures with one casting. Dispel Magic aimed at one of them, or at the magical effect on it, ends the charm on that creature. The casting's other creatures stay Charmed.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Dispel Magic": "Choose one creature, object, or magical effect within range. Any ongoing spell of level 3 or lower on the target ends." "On the target" can mean that the spell ends there, or that the whole spell ends because one of its targets was chosen. The model takes the first: Dispel Magic has one target, and nothing in it reaches a creature that may be out of its range.

## A220: A curse's end is the end of the spell that laid it

**Assumption:** When Remove Curse ends the curse of Bestow Curse or Hex, that casting ends with it, and so does the Concentration that kept it up. The caster of a Hex that ended this way can't move it to another creature. Hunter's Mark isn't a curse, so it goes on. A touched object spends the casting and changes nothing in Battle, which keeps no curse on an object and has no way to end a living creature's Attunement to one item: the table applies what the touch does to a cursed magic item. Curses that Battle leaves to the table, such as a Mummy's Rotting Fist, are the table's to end too.

**Rules basis / gap:** `.references/srd-5.2.1/spells.md`, "Remove Curse": "At your touch, all curses affecting one creature or object end." "Hex" says "You place a curse on a creature" and, "If the target drops to 0 Hit Points before this spell ends, you can take a Bonus Action on a later turn to curse a new creature." The text doesn't say whether Hex goes on without its curse. The model ends it, since everything the spell does is part of the curse. The other reading keeps Hex and its Concentration running on nobody until the freed creature drops to 0 Hit Points. `rules-glossary.md`, "Curses" leaves it to each effect to say what is a curse, and "Hunter's Mark" doesn't call its mark one.

## A221: What a creature that Polymorph turns into a Beast keeps, and what ends

**Assumption:** While Polymorph makes a creature a Beast, the Beast's Stat Block replaces the creature's game statistics, whether they come from a character sheet or from a Stat Block. The creature acts, defends, moves and perceives as the Beast.

- **Which Beasts:** the limit is a Stat Block's own Challenge Rating, or a character's whole level, all its classes together. The only Stat Blocks without one, which print "CR None", are of creatures that a spell or a magic item brings, such as the Otherworldly Steed of Find Steed. They print no level either, so such a creature can only become a Beast of Challenge Rating 0. The limit is always the true form's, also for a creature that is a Beast already. The caster picks the form after the failed save. The Swarm of Insects isn't offered, because the GM settles its Speed.
- **Temporary Hit Points:** the creature gets the Beast's Hit Points as Temporary Hit Points, unless it already has more, which it then keeps, as with Wild Shape. Those it already had, and those it gains later from another source, don't vanish with the spell. The spell ends as soon as it has none left, whichever they were.
- **The last Temporary Hit Point:** when damage takes it, the form ends first, and what is left of the damage falls on the creature's own Hit Points in its true form. A save to keep Concentration on another spell is then the true form's. A caster that turned itself into the Beast makes none, since its Polymorph is over.
- **What goes on:** its conditions, the effects on it, its Hit Points, its Concentration and the spells it cast before. Those keep the save DC they were cast with. It can end its Concentration, but it can't release a spell that it holds with Ready until it is itself again. It can still move an area that it made, such as a Moonbeam, or ram with a Flaming Sphere: the text forbids speaking and casting, and neither is a casting. It can also move its Major Image or its Faithful Hound, and order the creatures of its Animate Dead. A later attack with an earlier spell, such as Flame Blade or Vampiric Touch, isn't offered to it. That is a limit of the model, not a reading.
- **An attack in progress:** when a Reaction to the Beast's hit ends the form, that attack still deals its damage (A190). The rest of its Multiattack is lost, and so is a grapple that the hit would start.
- **What stops:** its class, species and feat features. One that was running, such as a Rage or a Sacred Weapon, ends and doesn't come back with the true form. Its armor, shield, weapons, ammunition and magic items do nothing. An attack that it Readied goes with the form that would make it, in either direction, and movement that it Readied stays.
- **Grapples and holds:** one that it holds ends, and so does a monster's hold by an attack, such as a Cloaker's Attach. Battle doesn't know which Beasts have a hand to grab with, so the creature isn't offered a grapple while it is a Beast, as in Wild Shape. A Beast's own attack that grapples works. One that holds the creature goes on.
- **Riding (A213):** a rider that becomes a Beast stays on its steed while the steed is still at least one size larger, and is off it without a saving throw otherwise. A steed that becomes a Beast carries nobody, since battle doesn't know which Beasts have the anatomy for it.
- **A monster's limited uses:** its Legendary Actions are ready again at the start of its turns, also while it is a Beast. A Recharge isn't rolled for then, since the table rolls only for what the creature can use.
- **One form at a time:** a new shape-shift replaces the one the creature has, so Polymorph ends a Wild Shape, an earlier Polymorph or every misty form on it, whether a casting of Gaseous Form or a potion gave it. An earlier spell ends with its last target. A misty form is the exception: one that the creature takes as a Beast lies over the Beast's, one that a Druid has as it uses Wild Shape stays over its new form, and whichever ends first leaves the other (A174).
- **No shape-shift possible:** a creature in a Moonbeam that stops it from shape-shifting still makes the save, but a failure changes nothing. The caster is asked for no form and doesn't concentrate. The caster's own Moonbeam is no obstacle, since that ended when it started casting. A failed save against Moonbeam holds the creature in its true form also when the Moonbeam's damage has already ended the form.
- **The table's:** where the creature fits, its voice, its personality, and a fall when it loses a Fly Speed of its own in the air. The table also settles what an Antimagic Field does to the form.

**Rules basis / gap:** `spells.md`, "Polymorph" says "The target's game statistics are replaced by the stat block of the chosen Beast, but the target retains its alignment, personality, creature type, Hit Points, and Hit Point Dice", "The spell ends early on the target if it has no Temporary Hit Points left", and "it can't speak or cast spells. The target's gear melds into the new form. The creature can't use or otherwise benefit from any of that equipment." It doesn't say what becomes of features that were running, of a held action or of a grapple, or which Temporary Hit Points count. `rules-glossary.md`, "Shape-Shifting" carries "any ongoing effects on you—conditions, spells, curses, and the like" over to the new form. The model reads that of what was put on the creature, not of its own features, which are part of the statistics that the Beast's replace. That sentence could also keep a misty form through Polymorph. The model ends it, since the mist is itself a shape-shift and not an effect on the form. `playing-the-game.md`, "Temporary Hit Points" says that they "can't be added together" and that "any leftover damage carries over to your Hit Points".

## A227: The damage roll of Dragon's Breath is its caster's, not the exhaling creature's

**Assumption:** The 3d6 of Dragon's Breath is a damage roll of the creature that cast the spell, also when another creature exhales. A Ray of Enfeeblement on the caster therefore takes its 1d8 off the exhale's damage roll, once for all the creatures in the Cone and before their saving throws. A Ray of Enfeeblement on the exhaling creature takes nothing off it, unless that creature is the caster.

**Rules basis / gap:** `spells.md`, "Dragon's Breath" says "Until the spell ends, the target can take a Magic action to exhale a 15-foot Cone. Each creature in that area makes a Dexterity saving throw, taking 3d6 damage of the chosen type on a failed save or half as much damage on a successful one." `spells.md`, "Ray of Enfeeblement" says "During that time, it also subtracts 1d8 from all its damage rolls." The first doesn't say whose damage roll the 3d6 is, and the second doesn't say whose roll it is when one creature cast the spell and another uses it. This is a reading, not settled RAW: the other one gives the roll to the exhaling creature, because it takes the Magic action. The model follows its own precedent. A95 counts the exhale as a damage roll of the casting, and A130 attributes its damage to the caster, whose curses alone it checks.
