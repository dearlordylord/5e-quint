# Space, Sight, Movement, and Areas

Part of [Modeling Assumptions](../../ASSUMPTIONS.md). Records rules choices where SRD 5.2.1 is silent or ambiguous.

### Sight, Light, Cover, and Movement

## A17: Standing from Prone requires a nonzero movement expenditure

**Assumption:** Standing from Prone is unavailable when half the creature's Speed, rounded down, is zero.

**Rules basis / gap:** `rules-glossary.md`, "Prone" requires spending movement equal to half Speed (rounded down) and bars standing at Speed 0, without stating whether Speed 1 (which rounds to a cost of 0) permits standing. Reading "spend" as requiring a nonzero cost disallows standing when the rounded cost is zero.

## A51: Hypnotic Pattern physical shake reachability is a Table Decision

**Assumption:** Ending Hypnotic Pattern by shaking an affected creature requires an exact caller-supplied witness that the acting creature can physically shake that target at the time of the Action. The witness imposes no numeric distance and is bound to that actor-target pair.

**Rules basis / gap:** `spells.md`, "Hypnotic Pattern" lets another creature use an Action to shake a target out of its stupor without specifying a distance (unlike `spells.md`, "Sleep", which requires being within 5 feet). Because SRD defines no reachability rule here, physical reachability is supplied by the table for that pair.

## A59: A Chromatic Orb leap measures cover from the previous target

**Assumption:** When Chromatic Orb leaps, the new target's cover against the new attack roll is measured from the previous target rather than from the caster. The table supplies that cover degree on the leap's geometry fact; a target with Total Cover from the previous target cannot be leapt to.

**Rules basis / gap:** `spells.md`, "Chromatic Orb" says the orb leaps to a new target within 30 feet of the previous target without stating where the new attack originates, while `playing-the-game.md`, "Cover" evaluates cover from the effect's origin. Treating the leap as traveling from the previous target places the origin there.

## A61: A Prone Levitated creature can't move along a path

**Assumption:** A creature that is both Prone and affected by Levitate cannot move along any path, though it can still spend movement to stand up.

**Rules basis / gap:** `rules-glossary.md`, "Prone" limits movement to crawling or standing, whereas `spells.md`, "Levitate" limits movement to pushing or pulling along a fixed surface as if climbing, and SRD does not specify how the two interact. Enforcing both restrictions permits no path movement (nothing is both crawling and climbing) while keeping standing up available.

## A62: A Jump spends its fixed movement whatever its path crosses

**Assumption:** A creature jumping under the Jump spell spends exactly 10 feet of movement regardless of movement surcharges crossed along its path (such as Difficult Terrain, spell-created Difficult Terrain, or moving closer through a Gust of Wind Line). Non-cost effects of crossed areas, such as damage per distance moved, still apply.

**Rules basis / gap:** `spells.md`, "Jump" specifies a fixed 10-foot cost rather than a per-foot rate, and `rules-glossary.md`, "Long Jump" charges no extra movement for crossing Difficult Terrain, but SRD is silent on other per-foot surcharges like Gust of Wind's. The model treats all per-foot movement surcharges uniformly and keeps the spend at 10 feet.

## A66: Cover adds after an AC floor

**Assumption:** An AC floor (such as Barkskin's minimum AC of 17) applies to the creature's own AC (base calculation plus its bonuses and penalties). Cover's AC bonus against a specific attack adds after that floor.

**Rules basis / gap:** `spells.md`, "Barkskin" and `rules-glossary.md`, "Cover" do not say whether an AC floor evaluates before or after attack-specific cover. Because cover belongs to an attack's geometry rather than the creature's own AC, it adds after the floor.

## A106: Sight is one decision; the table gives the geometry it turns on

**Assumption:** Whether one creature sees another is a single shared decision reporting every succeeding sense (vision, Truesight, Blindsight), checked independently of range, path, cover, and area membership:

- **Authority split and defaults:** The engine owns observer conditions (Blinded, Unconscious), senses (Stat Block or form, class features, Eldritch Invocations, species traits/lineages, active Stonecunning), and tracked effects (See Invisibility, Invisible, hiding, plane, Faerie Fire). The table supplies geometry only—distance, cover, open sight line, light at the target (including light shed by tracked effects such as Faerie Fire or Daylight), and worst obscurement along the line—and never overrides engine-owned state. Omitted facts are unknown, never false: ordinary vision assumes an open line in good light when spatial facts are absent, whereas whenever only a special sense could decide, missing facts yield unknown (never a sighting) and refuse dependent actions until supplied. A creature seeing itself is at its own position and needs no spatial facts.
- **Explicit table denials and objects:** An explicit table report that an attacker cannot see a target closes the sight line (including to Truesight). For an object, the table reports whether the attacker can see it, but a yes never grants sight to a Blinded attacker without Blindsight in range (when no exact object distance is given, a yes covers Blindsight range too).
- **Line of sight, obscurement, Darkness, and cover:** Line of sight is a separate answer: an open sight line with no Darkness the observer's senses cannot penetrate (unknown when spatial facts are absent). Fog, foliage, and magical Darkness anywhere on the line—including around the observer—block vision (fog and foliage are opaque to all visual senses); nonmagical Darkness counts only at the target, so a lit creature is visible across a dark room. Total Cover behind a transparent barrier leaves the sight line open, while anything opaque closes it. Blinded and an Invisible target do not break line of sight, and Blindsight does not rely on line of sight.
- **Senses, Wild Shape, and conditions:** Observer senses combine Stat Block or Wild Shape form senses with class features, Eldritch Invocations (Devil's Sight), and species traits (including chosen lineage); in Wild Shape, species-trait senses (lineage included) are set aside. Where multiple sources grant the same sense, the longest range applies. A rule asking whether a creature "has" a sense (such as Mirror Image) checks possession of the sense alone, not its range. Blinded's attack-roll penalties still apply even when Blindsight perceives the other creature. An Unconscious observer is unaware, disabling all senses. Stonecunning's stone-contact requirement is a table fact separate from sharing a surface (e.g., standing on wood while touching a stone wall satisfies both), and Tremorsense never counts as sight. A hidden creature that enters open view stays hidden until a listed rule event or the table ends it.
- **Point sight:** Sight of a chosen point (such as Call Lightning or Black Tentacles) uses the same shared decision: points are never Invisible or hidden, the table supplies their spatial facts, and unseen points are refused (except Glyph of Warding placement in A142).
- **Frightened source-sight:** Frightened's "within line of sight" uses the line-of-sight rule above (a table may judge it as "sees"). Before each attack roll or supported ability check (including spellcasting ability checks), the table answers one exact-roll source-sight question naming every current in-battle source of fear once; accepted spatial facts persist for that roller, roll question, and occurrence (replay may reorder identical source facts, not replace them), and target placement alone does not answer it. Any single source in line of sight imposes Disadvantage; missing source facts remain unknown. Out-of-battle sources and table-owned Initiative remain with the table, and Fear's end-of-turn line-of-sight save remains separate.
- **Frightened movement:** A Frightened creature cannot willingly move closer to any source of its fear, in sight or not. The table reports per source whether any part of a route moves closer, and any route that does is refused. This applies to movement via Speed, Reactions, features, and Jump, but not forced movement (push, drag, carry) or teleportation (which remain table rulings). Compelled flee routes away from a source need no extra check against that source (Dissonant Whispers from its caster, Command, Turn Undead; see A96).

**Rules basis / gap:** `rules-glossary.md` ("Blindsight", "Truesight", "Darkvision", "Tremorsense", "Blinded", "Invisible", "Unconscious", "Heavily Obscured", "Frightened", "Hide"), `playing-the-game.md` ("Vision and Light", "Unseen Attackers and Targets"), `classes.md` ("Devil's Sight"), and `character-origins.md` ("Elven Lineage") omit how a positionless table measures geometry, how obscurement or Darkness along a line versus at the target behaves, whether Blinded yields to Blindsight, whether "has" a sense checks range, how Wild Shape treats species-trait senses, and how Frightened measures line of sight or moving "closer" (including compelled movement). Hide lists Total Cover and line of sight separately, so transparent cover does not close the line, and unifying visibility under one shared decision keeps all sight-gated rules consistent.

## A127: Freedom of Movement stops what spells do to Speed, not what they do otherwise

**Assumption:** Freedom of Movement's boundaries and grapple escape work as follows:

- **Difficult Terrain:** Removes only the extra per-foot movement cost (from any source); other area effects (such as Spike Growth damage) and crawling's extra movement cost still apply.
- **Magical boundary:** Nonmagical Speed penalties (such as Weapon Mastery Slow, Hamstring Blow, Stunning Strike, heavy armor, Exhaustion, grapples, and nonmagical Stat Block actions) still apply. A condition set by the table with no recorded source is treated as nonmagical.
- **Speed reductions vs. other effects:** Magical reductions, halvings, or Speed-to-0 effects (e.g., Ray of Frost, Slow, Haste's lethargy, Hypnotic Pattern, Spirit Guardians) are suppressed—and ignored when combining castings of one spell—while Speed increases and non-Speed effects of the same spell (Slow's AC and action limits, Hypnotic Pattern's Incapacitated) remain. Speed 0 imposed by an unblocked condition (such as Unconscious from Sleep, or Petrified) also remains.
- **Pre-existing conditions:** Magical Paralyzed or Restrained conditions already active before casting are suppressed for Freedom of Movement's duration rather than ended, resuming if their source outlasts it.
- **Grapple escape:** Spending 5 feet of movement to escape a nonmagical grapple draws from the movement the target would have without the grapple (since Grappled sets Speed to 0), takes no action, and is unavailable if fewer than 5 feet remain or another effect still holds Speed at 0. Freedom of Movement does not prevent being grappled; a creature is in at most one grapple at a time (A128).

**Rules basis / gap:** `spells.md`, "Freedom of Movement" and `rules-glossary.md`, "Magical Effect" and "Grappled" do not state whether pre-existing magical Paralyzed or Restrained conditions end or are suppressed, whether Speed 0 from other conditions is blocked, or how a Speed-0 grappled creature pays 5 feet of movement to escape. Suppressing magical Speed reductions and named conditions without disturbing unrelated effects, and drawing the 5-foot escape from ungrappled movement, resolves each gap.

## A148: The table reports whether a creature is in the light its trait names

**Assumption:** For Stat Block traits that impose Disadvantage in sunlight (Sunlight Sensitivity, Sunlight Weakness) or Bright Light (Light Sensitivity), the table reports exposure and reports again when it changes:

- By default a creature is in neither light, so a battle beginning in sunlight—or a Druid assuming a Wild Shape form with such a trait—needs a report before the first affected roll.
- Sunlight and Bright Light are reported independently; neither is derived from the other, even when an effect like Daylight creates Bright Light sunlight.
- Whether partial illumination counts as being in the light is a Table Decision.
- Initiative is rolled before battle accepts light reports, so the table applies trait Disadvantage to Initiative itself.

**Rules basis / gap:** `monsters-A-Z.md` ("Kobold Warrior", "Shadow", "Cloaker") and `spells.md`, "Daylight" do not specify how partial exposure works, and the engine tracks no map coordinates, weather, or ambient light sources. Light exposure is therefore reported directly by the table per light category.

## A160: A hit that knocks a walking creature Prone stops its move

**Assumption:** A walking creature knocked Prone by a Reaction to its movement (such as a Dire Wolf's Opportunity Attack) stops where it was hit, just like one whose Speed the hit reduces to 0: the declared move is canceled and spends no movement—including any portion walked before the hit, since the engine does not track sub-segment distances—leaving its movement available to stand or crawl. A move already declared as a crawl continues. Other Opportunity Attacks already provoked by that same walk still resolve (with Advantage against the Prone creature, and even if the first hit reduced its Speed to 0), unless the first hit left the creature dead or Unconscious (A157). A creature following Command's Approach or Flee, or fleeing from Fear or Turn Undead, is asked for a new route. A flying creature rendered Unconscious or stripped of its Fly Speed by such a hit stops the same way and falls only after all already-provoked Opportunity Attacks resolve.

**Rules basis / gap:** `rules-glossary.md`, "Prone" and "Flying", and `playing-the-game.md`, "Opportunity Attacks" do not state what happens to the remainder of an interrupted declared move, to other simultaneously provoked Opportunity Attacks, or to the ordering between those attacks and a flying creature's fall. Canceling the interrupted walk preserves Prone's movement limits while letting already-provoked reactions finish before a fall.

## A196: Cover that the table doesn't name for an attacker is none

**Assumption:** When the table reports an attack and says nothing of cover on the attacker's side, nothing there hides the attacker from the target, and no question is asked for it. If the table says that the target can't see the attacker, that word stands, and no conclusion about cover is drawn from its silence.

**Rules basis / gap:** `playing-the-game.md`, "Unseen Attackers and Targets" gives Advantage against a creature that can't see the attacker, without saying who has to state it. Most attacks have no cover on the attacker's side, so a question at each of them would only slow the table. An attacker who stands behind something that hides them has a reason to say so.

## A194: The movement question names each creature that could make an Opportunity Attack, and the table names the reaches the walk leaves

**Assumption:** The model keeps no map. The movement question names every other creature that has its Reaction, can see the mover somewhere and has a melee attack, unless the mover took the Disengage action, and gives every reach that these attacks have. Whether a creature can see the mover counts all its senses, so a Blinded creature with Blindsight is named. The table reports each of these reaches that the walk leaves, with the distance right before the mover leaves it; a walk can leave two reaches of one creature. The table leaves out a creature that wouldn't attack the mover, such as its ally, because the model doesn't know the sides, and one from which the mover has Total Cover. A mover with Flyby and the sight that the table states are checked when the walk is answered.

- **Cover and sight:** the entry of each creature names what the table may add to its report: the mover's cover, and the line and the light between them. It leaves the sight out for a creature whose Blindsight covers its reach, and requires it from one that only its Truesight could show the mover.
- **The offer:** the creature chooses among the melee attacks whose reach is left, or lets the mover pass. The reach that is left is the shortest one that covers the reported distance: a mover that steps back from 5 feet is still within a reach of 10 feet and provokes no attack with a Glaive.
- **Refused:** a distance that none of the attacks reach, Total Cover, and the same reach reported twice.
- **Monsters:** an attack that is "Melee or Ranged" is offered only as a melee attack, and natural attacks count as weapons.

**Rules basis / gap:** `rules-glossary.md`, "Opportunity Attacks" lets a creature react when one "that you can see leaves your reach", with "one melee attack with a weapon or an Unarmed Strike". `equipment.md`, "Reach" adds 5 feet "when determining your reach for Opportunity Attacks with it", so each attack has its own reach. The rules don't say which attack the creature uses, so it chooses, nor whether a monster's natural attack, such as a Bite, is a weapon; the model takes it as one.

## A203: Levitate's self-movement counts all vertical travel against 20 feet per turn

**Assumption:** A caster moving itself vertically with Levitate can travel a total of 20 feet up and down on its turn. Add the absolute distances of all those segments, rather than the net change in altitude. Moving 15 feet up and 5 feet down uses the whole allowance; moving 15 feet up and then 10 feet down exceeds it.

**Rules basis / gap:** `spells.md`, "Levitate", says: "You can change the target's altitude by up to 20 feet in either direction on your turn." It does not specify how to combine multiple segments in opposite directions. Igor ruled on 2026-12-26: «но если вдоуг стол захотел вверх и вниз - это 25 и это он не может».

## A204: A push asks whether a third creature's grapple is still in range, and Open Hand Technique's Push counts from 5 feet

**Assumption:** When the Push mastery property or Repelling Blast pushes a creature that a creature other than the pusher grapples, or that grapples a creature other than the pusher, the question where the pushed creature ends also lists each of those grapples with its range in feet. The table answers for each whether the two are still within the grapple's range; a grapple out of range ends. A blocked push moves nobody and keeps every grapple. Open Hand Technique's Push ends a grapple between the Monk and the target when the 5 feet between them before the push, added to the push, exceed the grapple's range.

**Rules basis / gap:** `rules-glossary.md`, "Ending a Grapple": the grapple ends "if the distance between the Grappled target and the grappler exceeds the grapple's range". The model has no positions. A push straight away from the pusher tells the distance to the pusher only, not to a third creature, so the table states it. `classes.md`, "Open Hand Technique", says how far the push goes but not how far apart the two were. The hit is an Unarmed Strike, which reaches "a target within 5 feet of you" (`rules-glossary.md`, "Unarmed Strike"), and 5 feet is also the least distance between two creatures (A88).

**Implementation limit:** Open Hand Technique's Push, a Shove, Brutal Strike's push, a Stat Block attack's push or pull, and a spell's area push don't ask about a third creature's grapple yet. A Shove and a spell's area push, such as Thunderwave's, also leave a grapple between the pusher and the target.

## A225: Cloud's Jaunt is a magical teleport of the Goliath alone, and a use is spent where it is taken

**Assumption:** A Battle offers Cloud's Jaunt to a Goliath that chose it while the Goliath can take a Bonus Action and has a Giant Ancestry use left. Taking it spends both. The table reports an unoccupied space within 30 feet that the Goliath can see, and the space must not be the Goliath's own. The teleport spends no movement and provokes no Opportunity Attack. It takes what the Goliath wears and carries, but not its mount, so a rider is on foot after it. It also takes the Goliath out of a barrier that enclosed it. The teleport is magical, so a Goliath inside an Antimagic Field's aura isn't offered it, and the table's answer can't take the Goliath into the aura. A stat block grapple that prevents teleportation keeps it in too. A Goliath in a Wild Shape form has no Cloud's Jaunt. A Goliath in the form of a misty cloud can take it. Outside a Battle, the Character Sheet spends a use for it unless the Goliath is Incapacitated, and the table keeps where it goes.

**Rules basis / gap:** `character-origins.md`, "Goliath", says "As a Bonus Action, you magically teleport up to 30 feet to an unoccupied space you can see", and the benefit can be used "a number of times equal to your Proficiency Bonus". `rules-glossary.md`, "Teleportation", says that teleportation "is a special kind of magical transportation", "doesn't expend movement unless a rule tells you otherwise" and "never provokes Opportunity Attacks". It says "all the equipment you're wearing and carrying teleports with you", and a touched creature "doesn't teleport with you unless the teleportation effect says otherwise". A mount isn't equipment, so it stays. `spells.md`, "Antimagic Field", says "no one can teleport into or out of it". The trait doesn't say whether its own space counts as a space to go to; a teleport goes "elsewhere", so it doesn't. A Wild Shape form keeps "class features" but not species traits (`classes.md`, "Level 2: Wild Shape", "Game Statistics"). Cloud's Jaunt is neither an attack nor a spell (A174), and a teleport isn't a way of moving, since it goes "without moving through the intervening space" (A214), so Gaseous Form doesn't keep it in.

**Implementation limit:** The Battle doesn't know where the Goliath lands. The table keeps its space and judges sight and distance. A grapple that isn't a stat block's grapple against teleporting doesn't end by itself when the teleport takes the Goliath out of its range, also one that the Goliath holds; the same is true of Misty Step.

### Auras, Emanations, and Persistent Areas

## A97: A creature in several Auras of Protection keeps the one it chose until it chooses again

**Assumption:** A creature benefiting from an Aura of Protection keeps its chosen aura until it chooses another, which it may do at any time while in multiple auras; choosing one immediately ends the benefit of every other Aura of Protection on that creature. A Paladin benefits from its own aura by default until it chooses another Paladin's. Because the engine does not measure Emanations, the table reports aura membership, and reporting a creature in one Aura of Protection removes it from all others.

**Rules basis / gap:** `classes.md`, "Level 6: Aura of Protection" says a creature in multiple auras chooses one, but does not specify when the choice is made, how long it persists, or which aura a Paladin uses before choosing. Treating the choice as standing until changed and starting each Paladin in its own aura aligns with table-reported membership.

## A98: An aura's own Immunities don't decide whether the aura is active

**Assumption:** Whether an Emanation aura is active is decided from its origin's conditions ignoring Condition Immunities granted by any aura. A Paladin Incapacitated via Charmed (such as by Hypnotic Pattern) cannot keep its Aura of Protection active through its own Aura of Devotion. Even if another Paladin's active Aura of Devotion grants the first Paladin Immunity to Charmed (suppressing Charmed's effect on the first Paladin), the first Paladin's own aura stays inactive until the underlying Incapacitated cause ends.

**Rules basis / gap:** `classes.md`, "Level 6: Aura of Protection" (inactive while Incapacitated) and "Level 7: Aura of Devotion" (Immunity to Charmed while in the aura) create a circular dependency whenever Charmed causes Incapacitated—including across two Paladins' overlapping auras—and SRD defines no evaluation order. Evaluating aura activity without aura-granted Immunities breaks all self- and mutual-reactivation loops deterministically.

## A99: Casting Spirit Guardians doesn't make creatures already in the Emanation save

**Assumption:** A creature already inside Spirit Guardians' Emanation when the spell is cast makes no saving throw at casting time. Its first save occurs when the Emanation enters its space, when it enters the Emanation, or when it ends its turn there.

**Rules basis / gap:** `spells.md`, "Spirit Guardians" triggers a save when the Emanation enters a creature's space or the creature enters or ends its turn there, naming no appearance save (unlike `spells.md`, "Cloudkill"). Because SRD leaves ambiguous whether appearing around a creature counts as entering its space, the model follows the listed triggers and omits an appearance save.

## A100: Spirit Guardians' halved Speed doubles what each foot costs a member

**Assumption:** While the table reports a creature inside Spirit Guardians' Emanation, its Speed stat does not change, but each foot it moves costs twice its total movement price (doubling Difficult Terrain, crawling, and other extra costs as well). Remaining movement therefore halves upon entering and restores upon leaving (e.g., a Speed 30 creature that moved 20 feet before entering can move 5 more feet inside). Because membership is reported between moves (A97), the table splits paths at the Emanation's edge.

**Rules basis / gap:** `spells.md`, "Spirit Guardians" halves Speed inside the Emanation and `playing-the-game.md`, "Movement and Position" subtracts moved distance from Speed, without specifying how area-scoped halving interacts with movement already spent or exiting mid-turn. Doubling movement cost per foot inside halves remaining movement without erasing unspent movement upon exit.

## A101: Holy Aura's chosen creatures are its reported members, and only other attackers have Disadvantage

**Assumption:** The creatures chosen for Holy Aura are the members the table reports in its Emanation, which may include the caster itself, and the choice may change with each report so creatures entering later can be chosen. Attack rolls against a reported member have Disadvantage only when the attacker is not itself a reported member of that same aura; one chosen creature attacking another (e.g., while Charmed) rolls normally.

**Rules basis / gap:** `spells.md`, "Holy Aura" grants Advantage on saves to "creatures of your choice" and Disadvantage to "other creatures" attacking them, without stating whether choice is fixed at casting, includes the caster, or excludes chosen attackers. Treating choice as dynamic membership (A97), permitting self-selection, and reading "other creatures" as unchosen creatures settles all three ambiguities.

## A107: Castings of one damage-area spell that hold a creature at once act as one

**Assumption:** When multiple castings of the same damage-area spell hold a creature at the moment one would trigger a save (Conjure Woodland Beings, Spirit Guardians, Cloudkill, Insect Plague, Black Tentacles, Guardian of Faith, Conjure Animals, Wind Wall) or no-save damage (Wall of Fire), only the single most potent casting applies: higher damage (more or larger dice), breaking ties by most recent casting turn (round and turn order; two castings on the same turn are unranked). Overlapping castings share one per-turn limit per trigger: a creature that saved against (or took no-save entry or turn-end damage from) one casting while still held by it does not trigger another overlapping casting for that same trigger on that turn, though Wall of Fire's entry burn and end-of-turn burn remain distinct triggers. Leaving one area and entering another on the same turn triggers each separately.

An area holds creatures inside it even when it would do nothing more to them; at turn end, Wall of Fire also holds creatures within 10 feet of its burning side. Because the engine owns no positions, the table reports overlap for every other potentially affecting casting of that spell (unreported castings are never assumed empty). Membership is distinct from applicability: a rival displaces the requested casting only if it can affect the creature. Where sight is required, each caster uses its own sight state and spatial facts (requested if they could change which casting wins); a prior save still blocks overlapping castings while its area holds the creature even if that caster later loses sight of it. During a moving Cloudkill, an outranked casting skips the creature without a save and continues (queried per creature as its save comes up, discarding castings that ended earlier in the move), whereas a table-requested save for an outranked casting is refused. Different spells still apply independently.

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" applies only the most potent (or most recent on a tie) overlapping casting of the same spell, but does not define potency across damage areas with different save DCs or damage types, nor whether "once per turn" is shared across overlapping castings. Comparing damage dice and sharing the per-turn trigger limit while overlapping implements that non-stacking rule.

## A139: Stinking Cloud's Poisoned condition outlasts the cloud until the turn ends

**Assumption:** A creature that failed its save against Stinking Cloud keeps the Poisoned condition (and cannot take an action or Bonus Action) until the end of that turn, even if the cloud ends earlier through lost Concentration or strong wind.

**Rules basis / gap:** `spells.md`, "Stinking Cloud" gives the condition its own duration ("until the end of the current turn") and specifies that wind disperses "the cloud", without stating whether ending the spell ends an already-applied condition. Unlike spells that explicitly tie conditions to spell duration (such as Hold Person), the condition lasts for its stated turn duration independently.

## A142: Black Tentacles hurt a creature before they hold it, and each casting holds it separately

**Assumption:** On a failed save against Black Tentacles, damage applies before the Restrained condition; if that damage ends the spell (for example, the caster loses Concentration), no Restrained condition is applied. Moving the creature out of the area or succeeding on a later save there does not end the hold—only escaping or ending that casting does. Multiple castings that catch a creature restrain it independently: escaping or ending one casting releases only that casting's hold. When stored in a Glyph of Warding, Black Tentacles centers on the triggering creature with no ground-sight requirement.

**Rules basis / gap:** `spells.md`, "Black Tentacles" gives no order between damage and Restrained and names only spell end or the escape check to end the hold; `spells.md`, "Glyph of Warding" centers stored area spells on the triggerer without stating whether caster sight requirements remain. Applying damage before Restrained, isolating each casting's hold, and waiving sight for Glyph placement resolve these gaps.

## A146: Guardian of Faith asks for one save on a turn at most, and vanishes by the damage it deals

**Assumption:** An enemy saves against Guardian of Faith at most once per turn, whichever occurs first: entering within 10 feet of it or starting its turn there (matching A147; entering on another creature's turn counts for that turn). The table identifies enemies and reports both moments; no save occurs when the guardian appears.

The 60-damage vanishing threshold counts damage _dealt_ by the guardian rather than damage _taken_ by targets: 20 on a failed save and 10 on a success (or 10 and 0 against Evasion, which changes the save's outcome). Resistance, Vulnerability, Immunity, Temporary Hit Points, and overkill past 0 Hit Points do not change the count (an Immune target still adds 20; a Vulnerable target taking 40 adds 20). Extra damage from another source (such as Bestow Curse) is excluded. The damage that reaches or exceeds 60 is dealt in full before the guardian vanishes. When two guardians hold a creature, A107 picks the one it saves against and only that guardian's total increases.

**Rules basis / gap:** `spells.md`, "Guardian of Faith" does not specify how its entry and start-of-turn triggers combine on one turn, names no appearance save, does not cap the final hit, and says "dealt a total of 60 damage" without stating whether target defenses alter the tally. Separating damage dealt from damage taken aligns with `monsters-A-Z.md`, "Clay Golem" and `rules-glossary.md`, "Damage Threshold", though counting damage taken is an alternative reading.

## A147: An area that saves on the first entry on a turn or at a turn's start saves once per turn

**Assumption:** When an area's text triggers a save on entering "for the first time on a turn or starts its turn there" (Web, Sleet Storm, and Guardian of Faith in A146), a creature makes that save at most once per turn, whichever comes first. Starting its turn in the area and re-entering later on the same turn triggers no second save, while moving into the area on another creature's turn triggers separately for that turn.

**Rules basis / gap:** `spells.md`, "Web" and "Sleet Storm" pair first-entry and start-of-turn triggers without saying whether both can fire on one turn. Unlike end-of-turn areas—where walking in and staying would otherwise trigger twice unless capped (as in Insect Plague) or left uncapped (as in Wall of Fire, A152)—a creature starting its turn inside is already there, so the clause caps saves at once per turn.

## A150: Conjure Animals' pack moves 30 feet over its caster's turn, once the caster has moved

**Assumption:** The caster may move Conjure Animals' pack on its own turn only after spending movement on that turn (including in-place expenditure such as standing from Prone, but excluding zero-movement shifts such as Withdraw, teleporting, or being carried). The 30-foot limit is per turn, usable all at once or split between the caster's own steps, costing no action or caster movement; each segment ends in an unoccupied space the caster sees, measured by the table.

The pack "moves within 10 feet of a creature" only when a pack moved on that turn enters 10-foot proximity of a creature that was farther away (including in passing)—not from shifting near a creature already within 10 feet or from initial appearance. A creature saves at most once per turn across the three triggers; because forcing the save is optional, the caster may skip an earlier trigger to force a later one, and must see the creature at that moment. Whether the caster is within 5 feet of the pack is a persistent table report updated whenever either moves.

**Rules basis / gap:** `spells.md`, "Conjure Animals" does not clarify whether splitting a turn's movement grants multiple 30-foot pack moves, what counts as moving (`rules-glossary.md`, "Prone" includes standing among movement options), whether shifting near an already-close creature re-triggers the save, or whether appearance forces a save. Capping pack movement at 30 feet per turn once movement is spent and requiring a proximity transition resolves these gaps.

## A152: Wall of Fire burns a creature on entering the wall and again when its turn ends by it

**Assumption:** After Wall of Fire appears, a creature takes its no-save Fire damage once per turn upon entering the wall itself (re-entering on the same turn adds nothing, and entering the 10-foot zone beside the burning side does not trigger entry damage), and again when it ends its turn inside the wall or within 10 feet of the burning side (once per turn—ending inside the wall is a single burn even though both sentences name it). Entering the wall and ending that turn inside or near the burning side therefore burns twice on that turn; movement on another creature's turn counts separately, and the appearance save is apart from both. Because post-appearance damage involves no Dexterity saving throw, Evasion does not reduce it. The table tracks the wall's shape, burning side, and opacity for sight; when stored in a Glyph of Warding, the wall centers on the triggering creature.

**Rules basis / gap:** `spells.md`, "Wall of Fire" lists first-time-on-a-turn entry and turn-end triggers without adding a once-per-turn cap (unlike `spells.md`, "Insect Plague") and without start-of-turn wording (unlike A147), so entry and turn-end can both fire on one turn while overlapping turn-end wording inside the wall merges into one burn. `classes.md`, "Evasion" applies only to effects allowing a Dexterity save, and `spells.md`, "Glyph of Warding" centers stored area spells on the triggering creature.

## A167: Magic Circle hampers each creature of its types, and in reverse only those it holds

**Assumption:** The circle affects every creature of the chosen types, not one that the caster picks. In its ordinary direction such a creature has Disadvantage on attack rolls against targets inside the Cylinder, and can't possess, charm or frighten them, wherever it is itself, also when it got inside. In reverse the affected creatures are those inside the Cylinder: they are hampered against targets outside it, and a creature of the type that is outside acts normally. The circle stops only a willing crossing, so a push carries a creature across it. The saving throw comes with the teleportation or travel that would cross it; a failure leaves the creature where it was, and the action or Spell Slot it used is spent. A creature that can't act doesn't try to cross, so it makes no save. The table says who is inside and stops a creature that would walk across. A creature that Banishment takes from inside is inside again when it returns, since it reappears in the space it left; the table reports otherwise if that space is taken. An attack on an object inside the Cylinder has no Disadvantage in the battle; the table can add it.

An Antimagic Field that reaches only part of the circle suppresses it only there. A creature in the Field's aura isn't hampered by the circle, and a target in the aura isn't protected by it; everything outside the aura works as before. The table says who is in the aura when the Field is cast, and it calls for the crossing save only where the edge of the circle is outside the aura.

**Rules basis / gap:** `spells.md`, "Magic Circle": "The circle affects a creature of the chosen type in the following ways"; "The creature has Disadvantage on attack rolls against targets within the Cylinder"; "you can cause its magic to operate in the reverse direction, preventing a creature of the specified type from leaving the Cylinder and protecting targets outside it." The entry doesn't say whether the reversed circle also hampers creatures of the type that were never inside. This reads "the creature" in both directions as one that the circle affects, and in reverse those are the ones it keeps in. It doesn't say what a failed save does to the attempt's cost. `spells.md`, "Antimagic Field": spells "can't target or otherwise affect anything inside it", "Areas of effect created by spells or other magic can't extend into the aura", and "Ongoing spells ... are suppressed in the area", so nothing in it suppresses the rest of the circle.

## A168: Daylight dispels Darkness that its sunlight reaches, and the table says when

**Assumption:** The area of Daylight that can overlap an area of Darkness is its sunlight, the 60-foot Sphere or Emanation of Bright Light, and not the Dim Light around it. A spell of level 3 or lower whose Darkness shares any of that area is dispelled, whichever was cast first and even if they come to overlap later, as when somebody carries the lit object into the Darkness. The table reports the overlap at each of those moments: with the Daylight, with the Darkness, or later with the command that ends the Darkness. Darkness cast into the sunlight is spent and dispelled at once; it still dispels the weaker light that it reaches. Darkness cast with a higher slot and Daylight leave each other alone, and the table decides how bright the shared area is. The object only has to be out of anybody's hands while the spell is cast; it can be picked up afterwards.

**Rules basis / gap:** `spells.md`, "Daylight": "The sunlight's area is Bright Light and sheds Dim Light for an additional 60 feet", so the Dim Light is outside "the sunlight's area"; "you cast the spell on an object that isn't being worn or carried"; "If any of this spell's area overlaps with an area of Darkness created by a spell of level 3 or lower, that other spell is dispelled." The entry sets no moment for the overlap. It says nothing about Darkness of a higher level, and "Darkness" says only that "nonmagical light can't illuminate it" and that it dispels light of level 2 or lower.

**Implementation limit:** Weaker light that comes into standing Darkness, such as a Continual Flame torch carried into it, isn't dispelled yet: Darkness is only asked about the light it reaches as it is cast.

## A210: The table says who is entirely inside Silence, for its casting rule too

**Assumption:** The table keeps Silence's Sphere, its place, and the sound it stops. The caster's answer names the creatures entirely inside, the caster included if it is one of them, and the table reports the list again whenever a creature crosses the edge, on any creature's turn; until then the list stands. The creatures on it take no Thunder damage, have the Deafened condition, and can't cast a spell with a Verbal component: "there" means the same place as "entirely inside it" in the sentence before. The table applies objects' Immunity to Thunder damage and rules on what else needs sound, such as an item's spoken command word (`magic-items.md`, "Command Word" says it fails there).

What casts nothing still works inside: releasing a readied spell, using a spell that is already running (Call Lightning's next bolt), and casting from a stat block or magic item that needs no components. A casting of several turns that is under way can't go on, since each of those turns is part of casting the spell. A creature in an Antimagic Field's aura is free of the area while others stay in it, since the aura keeps areas of effect out.

**Rules basis / gap:** `spells.md`, "Silence" says "Casting a spell that includes a Verbal component is impossible there" without stating whether "there" also covers a caster who is only partly inside, or a spell cast before the area appeared. `rules-glossary.md`, "Ready" has the spell cast before its energy is held and released. `spells.md`, "Antimagic Field" says "Areas of effect created by spells or other magic can't extend into the aura", so the aura cuts a piece out of the Sphere. Its next paragraph, "Ongoing spells ... are suppressed in the area", means the aura's area too, so it doesn't end the silence outside it.

**Implementation limit:** Inside the area, Subtle Spell (`classes.md`, "Subtle Spell") is offered for every casting that takes the Magic action, and not for a Bonus Action, a Reaction, a smite, a spell being readied, a touch spell that a familiar delivers, or a casting of a minute or more. Silence itself can't be readied or cast as a Ritual, and Extended Spell isn't offered for it.

## A217: Each foot through Plant Growth's plants costs 4 feet, and any other extra feet are added

**Assumption:** A creature spends 4 feet for each foot it moves inside the Sphere of Plant Growth's Overgrowth, less the areas its caster excluded, whether it walks, climbs, swims or flies. Costs that come from anything else are added: Difficult Terrain such as rubble, crawling, or a Gust of Wind each make it 5 feet. Spirit Guardians doubles the whole price (A100). Undergrowth is what the 4 feet pay for, so the plants don't also make the ground Difficult Terrain, and Freedom of Movement doesn't lower the 4 feet. A foot inside two castings' areas costs 4 feet, not 7. A jump of the Jump spell keeps its fixed price (A62). The area stays when its caster dies, and Dispel Magic doesn't end it. The table keeps the Sphere and the excluded areas, leaves out what an Antimagic Field's aura covered at the casting, and says how many feet of a move are inside.

**Rules basis / gap:** `spells.md`, "Plant Growth" says "All normal plants in a 100-foot-radius Sphere centered on that point become thick and overgrown. A creature moving through that area must spend 4 feet of movement for every 1 foot it moves." `rules-glossary.md`, "Difficult Terrain" counts "Heavy snow, ice, rubble, or undergrowth", where "every foot of movement in that space costs 1 extra foot", and `spells.md`, "Speak with Plants" speaks of "Difficult Terrain caused by plant growth (such as thickets and undergrowth)". By those words the thicket could be Difficult Terrain too, at 5 feet for a foot. The model doesn't charge twice for the same plants, because the spell gives the whole price of moving through them. Two castings each ask for 4 feet for a foot, and 4 feet meet both. The spell's duration is Instantaneous, so "the spell's magic appears only for a moment and then disappears" (`spells.md`, "Duration"), and Dispel Magic ends an "ongoing spell". "Antimagic Field" says "Areas of effect created by spells or other magic can't extend into the aura".

**Implementation limit:** A battle starts without such areas, so plants overgrown before it have no price in it yet.

## A219: Faithful Hound bites whenever an enemy is near, and the table answers as its caster's turn starts

**Assumption:** At the start of each of the caster's turns, from the first one after the casting, the hound bites one enemy within 5 feet of it if there is any, also while the caster is Unconscious or can't act. The caster chooses which one, and where the bite falls among other effects of the same moment. The table keeps the hound's space and says which enemy it bites, that there is none, or that the caster is more than 300 feet away from it or was at any time since the casting, which ends the spell, so coming back in time doesn't save it. A caster on another plane counts as too far away. The hound doesn't bite the caster, a creature enclosed in a Resilient Sphere, or one in an Antimagic Field's aura. Two hounds of one caster never bite the same creature on one turn, since castings of one spell don't combine; they can bite two different creatures. A Magic action moves the hound up to 30 feet on any later turn of the caster, into a space that the caster needn't see, and moving it causes no bite. A dead caster has no more turns, so the hound bites nobody then. Sanctuary doesn't keep the hound from a creature.

**Rules basis / gap:** `spells.md`, "Faithful Hound" says "At the start of each of your turns, the hound attempts to bite one enemy within 5 feet of it" and "On your later turns, you can take a Magic action to move the hound up to 30 feet". It asks for a space "that you can see" only as the hound appears. It says the hound remains "until the two of you are more than 300 feet apart from each other", which ends it in the middle of a turn. The hound does nothing between two turns of its caster that the battle tracks, so the battle asks as the caster's turn starts. A hound on one plane and a caster on another have no distance between them, and the spell doesn't say which side of 300 feet that is. `spells.md`, "Sanctuary" asks for a save of a creature that "targets the warded creature with an attack roll or a damaging spell": the bite makes no attack roll, and the spell's one target, the space, was chosen as it was cast. `spells.md`, "Combining Spell Effects" says "the effects of the same spell cast multiple times don't combine", and `rules-glossary.md`, "Simultaneous Effects" lets the player whose turn it is choose the order.

**Implementation limit:** The table rules on the barking, the password and the hound's Truesight. Dispel Magic can't yet target the hound, and the table answers `noEnemyWithinReach` for a hound inside an Antimagic Field's aura. The battle refuses the move only when the caster is inside such an aura, so the table refuses to move a hound that is. A caster who goes more than 300 feet away on its own turn is still offered the move until that turn ends. The caster can't yet dismiss the spell, which `spells.md`, "Time Span" allows without an action.
