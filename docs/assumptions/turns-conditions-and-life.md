# Turns, Conditions, and Life

Part of [Modeling Assumptions](../../ASSUMPTIONS.md). Records rules choices where SRD 5.2.1 is silent or ambiguous.

### Turns, Time, Roster, and Battle Boundaries

## A2: Turn completion is a timing boundary

**Assumption:** Completing a creature's turn is the model's timing boundary for end-of-turn effects and advancing Initiative, not an additional player action.

**Rules basis / gap:** `playing-the-game.md`, "Combat" defines rounds and turns, and SRD effects trigger "at the end of your turn", without defining a separate action for ending a turn.

## A4: A round is the model's smallest elapsed-time unit

**Assumption:** Duration conversions treat a round as 6 seconds using whole rounds without prorating by Initiative; battle summaries must not multiply the highest round reached by 6 (that round may be incomplete). A round-based effect ends with its last round: on the first turn of the next round, only turn-start triggers of that effect still occur (neither Haste's extra action nor Slow's limits apply).

**Rules basis / gap:** `playing-the-game.md`, "Combat" says a round represents about 6 seconds without defining sub-round elapsed-time accounting or boundary timing after an effect's final round.

## A26: Stable recovery timers do not cross the battle handoff boundary

**Assumption:** Battle handoff may preserve a fresh Stable 0-Hit-Point state, but never carries partially elapsed Stable recovery time; non-battle state owns that calendar-time clock.

**Rules basis / gap:** `rules-glossary.md`, "Stable" and `playing-the-game.md`, "Damage and Healing" restore 1 Hit Point after 1d4 hours if unhealed, without defining how partial hours transfer across battle entry or exit.

## A27: Active Wild Shape does not cross the character-sheet handoff boundary

**Assumption:** Character-sheet handoff requires Wild Shape to have ended; an active Beast form is not persisted as durable sheet state, so ending a battle or departing reverts the Druid first (A183).

**Rules basis / gap:** `classes.md`, "Level 2: Wild Shape" defines duration and reversion, but defines no protocol for persisting durable character-sheet state while in Beast form.

## A33: Mid-combat roster and initiative changes are caller decisions

**Assumption:** Creatures may enter or leave combat at any time, keeping their Initiative slot until removed. Arriving creatures receive caller-supplied Initiative; summoned creatures follow an explicit summoning rule when one exists, otherwise caller-supplied Initiative. When the creature whose turn it is leaves, its turn is over, as a dead creature's is (A73): what lasts until the end of that turn ends, a Legendary Action can follow it, and the next living participant's turn starts as after any other turn. What lasts until the end of a later turn of a creature that leaves ends when it leaves, since that turn never comes.

**Rules basis / gap:** `playing-the-game.md`, "Combat" rolls Initiative at combat start and keeps order fixed across rounds, leaving mid-combat arrival, departure, and generic summoning Initiative undefined.

## A73: A dead creature's turn passes without being taken

**Assumption:** A dead creature takes no turn and makes no rolls, saves, or choices, but retains its Initiative slot so returning to life resumes its normal turn and effects lasting until the start or end of its turn still expire on time. Opening turns skip dead participants; if a resolved action or occurrence kills the current actor, the remainder of that turn passes to the next living participant. When no participant is alive, turn order holds, no actions are offered, and the table decides when the battle ends.

**Rules basis / gap:** `playing-the-game.md`, "Take Turns" and "Initiative Order" preserve turn order across rounds, while `rules-glossary.md`, "Dead" allows returning to life without settling whether dead creatures hold expiry boundaries or automatically end combat.

## A183: The table can end a battle while spells and features still last

**Assumption:** A battle ends whenever the table says so with no open decision, and the same rules apply when a single combatant leaves an ongoing battle (covering both effects on it and effects it gave to or held on others). Ongoing effects (spells with or without Concentration, Rage, potions, readied spells, grapples, Wild Shape) stop being tracked and do not enter the next battle; each is listed by name, target, source, and remaining duration for the table to adjudicate. Single-turn action states (Dodge, Help, readied attacks) are not listed. When a combatant leaves a battle that goes on, what it gave to others or held on them stops being tracked and is listed, a spell without Concentration such as Mage Armor included. An effect that by its own rule doesn't depend on that combatant stays on the creature and keeps running, such as what a potion gave (A123), an infernal wound, Burning, a Wand of Paralysis's condition (A159), and the spell of a Phantom Steed (A223).

- **Aid and Hit Point maximum:** Hit Points above a maximum that Aid no longer raises are cut to that maximum and named; Hit Points at or below that maximum are unchanged (unlike Aid ending mid-battle, since Aid is still running and the table deducts its 5 when it ends). If a drain (such as Life Drain) reduced the creature's own maximum to 0 so only Aid keeps it alive, it keeps a maximum of 1 and the report notes it dies when Aid ends unless restored first.
- **Conditions:** The Character Sheet keeps only conditions with no set end and no in-battle ending rule. Timed conditions (e.g., 24-hour Petrified, 1-hour Poisoned), conditions that also end by damage, repeated saves, or actions, plus Unconscious and Grappled are only listed.
- **Smothering:** A smothered creature can breathe again; suffocation Exhaustion levels end and the count is listed.
- **Gear and resources:** Remaining ammunition is named (no sheet tracks it), and thrown weapons remain the character's. Spent uses, points, and spell slots stay spent; because same-level slots are fungible in battle, spending draws from ordinary slots while any remain before Font of Magic–created slots (preserving Long Rest recovery of ordinary slots).

**Rules basis / gap:** SRD 5.2.1 defines effect durations (`spells.md`, "Mage Armor", "Aid", "Death Ward", "Guardian of Faith"; `classes.md`, "Level 1: Rage", "Font of Magic"; `rules-glossary.md`, "Concentration", "Suffocation") but has no end-of-battle boundary. Because the model tracks time only in combat turns, it settles durable state and hands active durations to the table.

## A187: A character rights itself when it leaves a battle, unless a condition it keeps holds it

**Assumption:** A character who leaves a battle Prone, because the battle ends or because it leaves one that goes on, gets up: the Character Sheet doesn't keep Prone, and the table is told who left Prone. An effect or a grapple that A183 leaves to the table can still hold its Speed at 0; then the table lets it get up once that ends. A character who comes back to the same battle comes back standing. Prone stays on the sheet only beside a condition that the sheet keeps and whose Speed is 0 (Paralyzed, Petrified, Restrained). A character at 0 Hit Points or knocked out isn't named: the next battle makes it Unconscious, and so Prone, again. Exhaustion doesn't keep Prone, though it can lower to 0 a Speed that heavy armor already lowers.

**Rules basis / gap:** `rules-glossary.md`, "Prone" lets a creature right itself for half its Speed and not at Speed 0; "Paralyzed", "Petrified" and "Restrained" set the Speed to 0, and "Unconscious" leaves a creature Prone when it ends. The rules don't say when a creature stands up after combat. A sheet has no turns, so the model takes the first moment at which it could.

## A215: A summoned creature takes its turn directly after its caster's

**Assumption:** A creature that a spell brings into the battle on its caster's Initiative count (Find Steed) takes its turn directly after its caster's, ahead of any other creature with that count, and has a whole turn from the round it appears in.

- **Unridden steed:** It acts as its Stat Block says, and the table chooses what it does, also while its caster is Incapacitated. A213 says what a ridden one does.
- **Leaving:** The steed leaves the battle at 0 Hit Points or when its caster dies; killed on its own turn, that turn is over. One that an attack knocks out has 1 Hit Point and stays, and so does the steed of a caster at 0 Hit Points who isn't dead. What it wore or carried lies where the table says.

**Rules basis / gap:** `spells.md`, "Find Steed" says that the steed "shares your Initiative count", and that it "takes its turn immediately after yours" while its caster is Incapacitated, but not in what order the two act otherwise; `playing-the-game.md`, "Initiative" leaves the order of equal counts to the GM or the players. The model takes the one order the entry names, so that it doesn't change with a condition. The entry also says that the steed "disappears if it drops to 0 Hit Points or if you die", and nothing else ends its stay: the steed of a living caster whom the table takes out of the battle stays, while a familiar goes with its owner.

## A216: Creatures made from remains wait for orders, and Dodge until they get them

**Assumption:** The Skeletons and Zombies that Animate Dead makes follow these rules:

- **How many, and which:** The slot's number is one total for the casting, and the caster can mix Skeletons and Zombies in it. The table says which bones and corpses lie there. The body of a creature that died in the battle is a corpse, not a pile of bones; used, it can't be reanimated or brought back to life again. The table names such a body by its id: the model can't tell when the table calls one other remains, as it can't for any bones it says lie there.
- **Initiative:** Each creature has a count of its own from the round it appears in. The table makes one roll for all the Skeletons of a casting and one for all its Zombies.
- **Orders:** One Bonus Action gives any number of the caster's creatures the same orders, which replace the ones they had. Orders for a creature's next turn end with that turn. A general order stands until another replaces it, and only the table knows what it says and when its task is complete.
- **Without orders:** The creature takes the Dodge action as its turn starts, after what the start of a turn brings, and is then offered only what takes no action, Bonus Action or attack, such as moving. The table says whether a move avoids harm. An effect that decides the creature's turn (Command, Confusion, Turn Undead) decides it still. The creature isn't kept from Reactions.
- **Their maker's death:** Nothing in the spell ends the creatures' stay or their orders when their maker dies or drops to 0 Hit Points. Nobody can give them new orders then.

**Rules basis / gap:** `spells.md`, "Animate Dead" says that a creature "takes the Dodge action and moves only to avoid harm" when "you issue no commands", and that "you animate ... two additional Undead creatures for each spell slot level above 3", but not when in its turn it Dodges, whether the additional ones can be of the other kind, or what happens when the caster dies. `playing-the-game.md`, "Initiative" has the GM roll once for a group of identical creatures.

## A222: A summoned creature whose spell lasts disappears the moment that spell ends

**Assumption:** The spell that keeps a creature in the battle (Giant Insect) is an effect on that creature. The creature disappears once the effect is gone: when its caster stops concentrating, when the duration is over, or when Dispel Magic ends the spell on the creature. What the creature's own attacks and Bonus Actions left on others goes with it.

- **Venomous Spew:** Like Fell Glare (A214), it isn't magical, so Magic Resistance gives no Advantage on the save, and it can target the insect's own caster.
- **At 0 Hit Points:** The creature disappears, and its caster's Concentration goes on until the caster ends it or it is broken.
- **When its caster leaves:** A creature whose spell needs its caster's Concentration leaves the battle with a caster whom the table takes out of it.
- **Commands:** What the creature does on its turn is what its caster commands, which takes no action. When its caster commands nothing, the table takes the Dodge action for it and moves it out of danger. Whether it hears its caster, and what danger is, are for the table to say.

**Rules basis / gap:** `spells.md`, "Giant Insect" says that the creature "disappears when it drops to 0 Hit Points or when the spell ends", and "If you don't issue any, it takes the Dodge action and uses its movement to avoid danger", but not whether the spell ends with a creature that dropped to 0 Hit Points, or how the table tells an uncommanded creature. A caster who can't command it because of the Incapacitated condition has lost Concentration, so that its creature is gone.

## A213: Riding the steed of Find Steed

**Assumption:** A caster can ride the steed its Find Steed brought, as a controlled mount, while the steed is at least one size larger than it.

- **One turn a round:** The steed keeps its own place in the Initiative order, directly after its caster's (A215). On its rider's turn it has its own whole movement, one action, Dash, Disengage or Dodge, and one Bonus Action (A214), also on the turn it is mounted. An effect that limits what it can do on its turn, such as Slow, limits it then too. If it has moved, acted or taken a Bonus Action then, or is still ridden and controlled when its own place comes, it does nothing more there. A steed whose rider got off without using it, or is Incapacitated, takes its ordinary turn. So does one while a spell decides what it does on its turn (Command, Confusion, Fear, or a direction given with Compulsion): its rider can't direct it then. Its Dodge lasts until its next turn starts.
- **Mounting and moving:** A Prone rider can't mount or dismount, and neither can one whose Speed is 0. An Incapacitated rider can. A rider doesn't use its own movement while mounted, except to dismount or stand up. When it moves by itself outside its move, as with a Readied movement or a feature that lets it move, it dismounts first and pays half its Speed out of that movement, so a feature that gives it half its Speed takes it nowhere.
- **Opportunity Attacks:** When the steed moves, it provokes them and its rider doesn't.
- **The saving throw:** The rider makes one DC 10 Dexterity saving throw once the act that caused it is over, also when several causes came together. It is due when the steed is pushed, pulled or lifted against its will, also when the same effect moves its rider with it, or when the rider or the steed is knocked Prone. The steed's own movement doesn't count, also when a spell compels it, nor does a rider or steed that drops Prone by choice. A steed that let a spell lift it without a saving throw isn't moved against its will, now or when the caster changes its height later, and neither is one that its own rider lifts. A rider that stays on keeps the Prone condition it was given.
- **Off without a saving throw:** What moves only the rider, such as a push, a teleport, or a spell that makes it move by itself (Command), takes it off its steed without falling, and so does a steed that disappears or is no longer larger than its rider.
- **Dimension Door:** Whoever it brings, the caster or the creature with it, arrives in a space of its own. A rider or a steed that goes along is parted from the other without a saving throw, also when the rider brings its own steed.
- **Carried by a Monk:** A creature that a Monk moves with it by Step of the Wind (Heightened Focus) is willing. A rider that is carried is off its steed without a saving throw, and a steed that is carried takes its rider along.
- **Misty cloud:** While Gaseous Form makes the steed or the rider a misty cloud, the steed can't carry it: the rider is off without a saving throw, and can't mount.
- **Polymorph:** A steed that Polymorph makes a Beast carries nobody, whatever its size: the rider is off without a saving throw, and can't mount (A221).
- **Resilient Sphere:** A sphere around the steed or the rider encloses that one creature, so it parts them: the rider is off without a saving throw, and can't mount.
- **Blink and Banishment:** A rider that vanishes from the battlefield leaves its steed behind, without a saving throw, and is on foot when it returns. The steed's place comes after the roll that Blink makes at the end of its rider's turn, so the steed then takes its ordinary turn, unless it has moved or acted on its rider's.
- **Areas:** When the steed moves through an area that deals damage for the distance a creature travels, such as Spike Growth, the steed takes it and its rider, carried above the ground, doesn't.

**Rules basis / gap:** `playing-the-game.md`, "Controlling a Mount" says that a mount's Initiative "changes to match yours when you mount it" and that it "moves on your turn as you direct it", and `spells.md`, "Find Steed" says that the steed "functions as a controlled mount while you ride it" and "takes its turn immediately after yours" while its caster is Incapacitated. Neither says what is left of the steed's own turn when its rider gets on or off in between. "Falling Off" asks for the saving throw when "an effect is about to move your mount against its will" and when "you're knocked Prone or the mount is". It doesn't say what happens when only the rider is moved or when the mount is gone, nor whether a rider that stays on is still Prone, nor who directs a mount that a spell compels. `spells.md`, "Spike Growth" deals its damage "when a creature moves into or within the area", without saying whether a rider moves. `rules-glossary.md`, "Opportunity Attacks" spares a creature that is moved "without using its movement, action, Bonus Action, or Reaction". `rules-glossary.md`, "Prone" leaves a Prone creature only crawling and standing up. A mount needs "an appropriate anatomy", which a cloud doesn't have; `spells.md`, "Gaseous Form" leaves a creature its Fly Speed as "only method of movement", without a word on riding. `spells.md`, "Resilient Sphere" encloses "a Large or smaller creature" and lets nothing through its barrier, without saying what becomes of a rider on that creature.

**Implementation limit:** Only the steeds of Find Steed, by its caster alone, and of Phantom Steed (A223) can be ridden. The table says whether the steed is within 5 feet, and where a rider lands.

## A223: Phantom Steed's mount rolls its own Initiative, and fades with its rider on it

**Assumption:** The steed of Phantom Steed follows A213 as a mount, with these differences:

- **Initiative:** The steed rolls Initiative as it appears, comes after the creatures it ties with, and takes an ordinary turn on that count while nobody rides it. When a creature mounts it, its place moves to directly after that rider's, on the rider's count and before others on that count, and stays there after the rider gets off. When the rider also has the steed of Find Steed, the last one mounted comes first. The table chooses what an unridden steed does.
- **Turns in a round:** Each rider directs a whole mount's turn on the turn it mounts the steed, also when the steed had its ordinary turn before in the round, or another rider directed it. The steed itself takes at most one ordinary turn in a round: when its place had passed before a rider moved it, it does nothing at the new place until the next round. The new place still ends as a turn of the steed's does: a save that the steed repeats at the end of each of its turns is made again there, in the same round.
- **Who rides:** The caster, or a creature that the table says the caster lets ride. The caster can choose at any time while the spell lasts, and choose another creature later. The steed carries one rider at a time.
- **The end of the spell:** The spell ends after 1 hour, when it is dispelled, or when the steed takes any damage, also damage that only takes Temporary Hit Points. Damage reduced to 0 doesn't end it.
- **Fading:** When the spell ends, the steed stays until the tenth round after that starts. It still carries the rider it has, who can direct it, but takes no new one. Then it disappears, and a rider who is still on it is on foot without a saving throw and without the Prone condition.
- **A steed at 0 Hit Points:** Damage that brings the steed to 0 Hit Points ends the spell too. The steed no longer moves or acts, and fades like any other: its rider stays on it until it dismounts or the minute is over. One that dies without taking damage stays, dead, until the spell ends.
- **Its caster:** The steed stays when its caster dies or leaves the battle, and another casting doesn't replace it.

**Rules basis / gap:** `spells.md`, "Phantom Steed" says that "For the duration, you or a creature you choose can ride the steed", so nobody new gets on once the spell has ended, that it "uses the Riding Horse stat block", and that when "the spell ends, the steed gradually fades, giving the rider 1 minute to dismount". Unlike "Find Steed" it says nothing of the steed's Initiative, of one steed at a time or of the caster's death, nor when the rider is chosen, what the steed can do while it fades, or what becomes of a rider who stays on. `playing-the-game.md`, "Controlling a Mount" says that a mount's Initiative "changes to match yours when you mount it", but not that it changes back, and that a mount "can move and act even on the turn that you mount it", without a word on a turn it had before. "Ties" says that on a tie "the GM decides the order among tied monsters" and "if the tie is between a monster and a player character", and that "the players decide the order among tied characters". `playing-the-game.md`, "The Order of Combat" says that "During a round, each participant in a battle takes a turn", and "Initiative" that the "Initiative order remains the same from round to round". The minute is the rider's to dismount in, so a steed that is killed doesn't throw its rider.

**Implementation limit:** The table says whether a rider that isn't the caster was chosen. The travel pace, and equipment that vanishes when it is carried more than 10 feet away, are the table's. A battle can't start with the steed, and it isn't kept after one. On a tie the steed is placed last as it appears; the GM's choice isn't asked.

## A214: The Bonus Actions and Life Bond of the steed of Find Steed

**Assumption:** A ridden steed can take its Bonus Action (Fell Glare, Fey Step or Healing Touch) on its rider's turn, when the rider says so, beside its movement and its one action.

- **Fell Glare:** The target is any creature that the steed can see except the steed itself, also its rider. It has the Frightened condition until the end of the caster's next turn, which on the caster's own turn is the turn after that one. The steed is the source of its fear. If the steed leaves the battle, the condition ends early.
- **Fey Step:** It needs no sight of the space it goes to. Teleportation is magical, so a steed can't do it while it or its rider is in an Antimagic Field or in a grapple that prevents teleportation. It isn't moved against its will, so its rider makes no saving throw against falling off.
- **Magical or not:** Only Fey Step is magical. A creature that a spell brings acts by itself, so its Fell Glare isn't an effect that the spell created, and Magic Resistance gives no Advantage on the save.
- **Healing Touch:** The steed can heal itself. This isn't a spell, so Life Bond doesn't share what it heals.
- **Life Bond:** It shares the Hit Points that the caster really regained, not the ones that the spell rolled. A spell that a magic item casts counts. A potion, Lay On Hands or another feature doesn't.
- **Resilient Sphere and Gaseous Form:** Through a sphere around the steed or another creature, Healing Touch and Fell Glare reach nobody, and Life Bond shares nothing (A175). A steed in a sphere can still heal itself, and Fey Step takes it out, which ends the spell. A steed that is a misty cloud keeps its Bonus Action, since it is neither an attack nor a spell (A174). That includes Fey Step: a teleport isn't a method of movement, because it goes "without moving through the intervening space".

**Rules basis / gap:** `playing-the-game.md`, "Controlling a Mount" gives a controlled mount "only three action options during that turn: Dash, Disengage, and Dodge", and says nothing about Bonus Actions. `spells.md`, "Find Steed" has the steed teleport "along with its rider", which a steed could never do if it had no Bonus Action while it is ridden. "Fell Glare" doesn't say whether "your next turn" on the caster's own turn is the current one, nor whose fear it is; "Frightened" needs a source. It says only "until the end of your next turn", and nothing about a steed that is gone by then. `playing-the-game.md`, "Healing" settles what is regained near a creature's maximum: "you regain 6 Hit Points, not 8". `rules-glossary.md`, "Teleportation" calls teleportation magical and asks for sight of the destination only where the effect does. `spells.md`, "Gaseous Form" says that "the target's only method of movement is a Fly Speed of 10 feet", and "Teleportation" that it "doesn't expend movement unless a rule tells you otherwise". "Magical Effect" counts what "is created by a spell, a magic item, or a phenomenon that a rule labels as magical", and doesn't say whether that reaches what a summoned creature does.

**Implementation limit:** The table says how far the steed is from the caster, a target or its new space.

### Compelled Turns, Restricted Actions, and Banishment

## A52: Command's Halt prevents Dropping Prone

**Assumption:** While Command's Halt applies on its turn, the target cannot voluntarily drop Prone, even though its Speed is not 0.

**Rules basis / gap:** `spells.md`, "Command" states a Halted target "doesn't move", while `playing-the-game.md`, "Dropping Prone" bars dropping only at Speed 0 without saying whether dropping counts as moving; the model treats "doesn't move" as barring any voluntary position change.

## A96: A turned creature moves as far as the table rules it can, then its turn ends

**Assumption:** On each of its turns, a creature turned by Turn Undead must first move away from the Cleric along a table-supplied route (which may be shorter than remaining movement, or nowhere to go), after which its turn ends. Any Undead of the Cleric's choice within 30 feet qualifies without requiring sight. If damage (such as an Opportunity Attack) ends the effect partway, the creature finishes the declared route and keeps the rest of its turn.

- **Interaction with Command:** A turned creature with a Command order follows it first where its conditions allow: Frightened still prevents willingly moving closer to the Cleric (who may differ from Command's caster), so an Approach or Flee route may be shorter or blocked; if Approach finishes without ending the turn, the creature then moves away from the Cleric with remaining movement. Grovel, Drop, and Halt are followed as written, and the creature moves away again on its next turn.
- **Condition Immunity:** Condition Immunity prevents each condition, not the failed save's movement obligation. An Undead immune to Frightened still suffers Incapacitated and moves away, but follows Command orders without fear-route restrictions; one immune to both Frightened and Incapacitated (e.g., Swarm of Crawling Claws) still moves away and ends its turn after moving until the minute expires, it takes damage, or the Cleric becomes Incapacitated or dies.

**Rules basis / gap:** `classes.md`, "Level 2: Channel Divinity" (Turn Undead), `rules-glossary.md`, "Incapacitated", and `spells.md`, "Command" do not define how "as far from you as it can" is measured, whether mid-move damage aborts a route, how Turn Undead orders against Command, or whether "for that duration" ties movement to the conditions or the minute. The model delegates route length to the table, prioritizes Command's one-turn order subject to Frightened, and treats the movement obligation as independent of Condition Immunity.

## A116: Fear's flight comes first in the turn, takes the Dash only with somewhere to go, and leaves the rest of the turn

**Assumption:** A creature Frightened by Fear must flee at the start of each turn—after standing from Prone if needed, but before other choices—taking Dash and moving along the safest table-supplied route (which may be shorter than full dashed movement). If it cannot move or the table rules it has nowhere to go, it does not take Dash; if it cannot take Dash, it flees with the movement it has. Afterward, its turn continues (remaining movement and Bonus Action stay open). Multiple Fear castings trigger only one flight per turn, and a Command order for that turn takes precedence (A96). Every creature failing the initial save drops what it is holding even if immune to Frightened, though only a Frightened creature flees. The end-of-turn repeat save occurs only when the table rules it has no line of sight to the caster.

**Rules basis / gap:** `spells.md`, "Fear" requires a Frightened target to Dash and move away "unless there is nowhere to move" without specifying turn ordering, partial routes, whether being blocked spares Dash, or remaining turn options. Fleeing first prevents acting beside the caster before running, and skipping Dash when blocked matches the text's exception.

## A119: A creature in Banishment's demiplane is out of reach but keeps its turns, and one sent to another plane has no more turns

**Assumption:** While Banishment holds a creature in the harmless demiplane, nothing on the battlefield can target or affect it, and it cannot act, react, or move there. Its grapples end on both sides upon departure, it is in no battlefield aura, and any aura or light it carries goes with it. It keeps its Initiative slot and turns so start/end-of-turn expiries and saves run on schedule; on its turn it can only end the turn, drop Concentration, or end an active toggleable feature. Immunity to Incapacitated does not stop transport or permit battlefield actions. When the spell ends early, the table places the returning creature; if an Aberration, Celestial, Elemental, Fey, or Fiend stays away the full minute, it remains listed on another plane and its turns pass automatically until the table removes it.

**Rules basis / gap:** `spells.md`, "Banishment" transports the target to a demiplane (and permanently banishes extraplanar types after 1 minute) without stating what happens to its turns, grapples, auras, lights, or Incapacitated immunity. Another plane is out of all battlefield ranges while time continues to pass normally.

## A121: Which of Bestow Curse's curses applies, and what its forced Dodge costs

**Assumption:** A creature affected by multiple Bestow Curse castings keeps all of them, with only the most recent active regardless of curse option, caster, or slot level; an earlier casting resumes if the newer one ends first. Failing the turn-start save against the Dodge curse forces Dodge immediately, spending the Action while keeping movement, Bonus Action, and any extra action. A creature unable to take actions (e.g., Incapacitated) is not asked for the save.

**Rules basis / gap:** `spells.md`, "Combining Spell Effects" applies the most recent equally potent casting and "Bestow Curse" forces Dodge "on that turn" without ranking curse options or timing the Dodge; treating castings as equally potent and taking Dodge at turn start prevents spending the Action beforehand.

## A133: Confusion's roll tells Battle what the turn allows, and the table picks the direction and the random creature

**Assumption:** A creature that fails its save against Confusion rolls 1d10 at the start of each subsequent turn; failing during its own turn (e.g., a caster inside the Sphere) immediately removes Bonus Actions and Reactions without rolling for that turn. Beyond the spell's behavior table:

- **Roll 1 (random direction):** Movement and standing from Prone are allowed, with no action; the table moves the creature in the rolled 1d4 direction as far as it can go.
- **Roll 7–8 (melee attack):** Exactly one melee attack with the Attack action against a creature—Extra Attack, Multiattack, Cleave, and Horde Breaker add no attacks, thrown weapons cannot be thrown, and objects cannot be targeted. The table picks the random creature within reach and ends the turn if none exists.
- **Non-action options and overlaps:** Choices that are neither movement nor an action stay open on every result (e.g., changing grip, or swapping a weapon with the 7–8 attack, as under Command's Halt, A65). Under multiple Confusion castings, the creature makes one roll (for the most recent) that governs the turn until the last casting ends, and repeats a save against each casting at turn end. When combined with Command's Approach or Flee, both limits apply (e.g., a 2–6 leaves no movement to obey).

**Rules basis / gap:** `spells.md`, "Confusion" and "Combining Spell Effects" do not explain how to pick a random creature or handle blocked movement (requiring table map rulings), whether Extra Attack or Multiattack add attacks to "one melee attack", or how overlapping castings pair with per-casting saves.

## A134: Compulsion's directed move comes before the creature's other movement and the end of its turn, and only a creature that moved repeats the save

**Assumption:** The caster may designate a horizontal direction with a Bonus Action starting on the casting turn, even if targets are no longer within 30 feet; each designation applies to every still-Charmed target's next turn only and replaces any earlier one. On that turn, the creature may take actions, Bonus Actions, and stand from Prone first, but cannot move otherwise or end its turn before moving along the safest table-supplied route in that direction (no Dash is compelled, unused movement after a shorter route stays its own, and the movement provokes Opportunity Attacks). A Command order for that turn takes precedence (A96). A creature that cannot move, or has nowhere to go in that direction, stays put, consumes the designation, and makes no repeat save.

**Rules basis / gap:** `spells.md`, "Compulsion" requires moving in the designated direction and repeating the save "after moving in this way" without specifying turn ordering, Dash, or blocked targets; `playing-the-game.md`, "Avoiding Opportunity Attacks" only exempts movement not using the creature's own movement. Because the repeat save requires moving, an immovable target makes none.

## A166: What a creature did in Aura of Courage counts once Abjure Foes limits it again

**Assumption:** Abjure Foes restricts a target to one of move, action, or Bonus Action only while its Frightened condition is active. Inside Aura of Courage or under any other Immunity to Frightened, the creature has all three—even if it already spent its one before entering the aura that turn. If it leaves the aura while Abjure Foes lasts, the limit returns immediately and counts what it already did that turn (having moved or acted leaves nothing more; having done neither leaves its one choice).

**Rules basis / gap:** `classes.md`, "Abjure Foes" restricts a Frightened target to one choice per turn and `classes.md`, "Aura of Courage" suppresses Frightened without ending it, without saying whether activity while suppressed counts once the limit resumes. Because the limit governs the whole turn, prior turn activity counts.

## A173: Blink rolls last at the end of each of ten turns, and its caster is out of reach until its next turn or the spell's end

**Assumption:** Blink's d6 comes after everything else at the end of the caster's turn, on the turn of the casting and the nine after it: ten rolls. A caster at 0 Hit Points still rolls, and a dead one doesn't. On a 4 to 6 the caster is on the Ethereal Plane until the start of its next turn, or until the spell ends if that comes first. Battle ends the minute as a new round starts, so after the tenth roll a caster that isn't first in Initiative is back before its own turn, and one that is last is back at once, though out of its grapples and auras. Until then it is out of reach the way a creature in Banishment's demiplane is (A119): nothing on the battlefield targets or affects it, it takes no Reactions, and its grapples, auras, light and the areas that start from it (Spirit Guardians, Gust of Wind) are gone. It leaves the auras of others, and a Silence it is in (A210), until the table reports it back in them, and its Warding Bond gives it none of the damage. An area it left there (Wall of Fire, Silence), its Concentration and the spells on it go on. Nobody on the battlefield sees it, or has line of sight to it, except with See Invisibility or Truesight. A banished caster goes from the demiplane to the Ethereal Plane and back to the demiplane. A second casting replaces the first. Dispel Magic ends the spell, but can't reach it while the caster is away. The table picks the space of the return, tells the caster what it sees while it is away, and knows of anyone else on the Ethereal Plane, whom Battle doesn't let the caster affect.

**Implementation limit:** Battle doesn't know the Ethereal Sight of a Ghost or a Phase Spider, a trait that its Stat Block has only as text. It treats such a monster as one that doesn't see the caster while it is away, so one that the caster frightens has no Disadvantage from it then.

**Rules basis / gap:** `spells.md`, "Blink": "You can affect and be affected only by other creatures on the Ethereal Plane", and "You return to the other plane at the start of your next turn and when the spell ends if you are on the Ethereal Plane". It doesn't say at which moment of the tenth round the minute is over; Battle counts every duration in rounds. Nor does it say what happens to an area already on the battlefield: the sentence is read as about what the caster does while it is away, and about effects that start from it or act on it. The caster decides the order of what ends with its turn (`rules-glossary.md`, "Simultaneous Effects") and could roll before an area affects it; Battle currently fixes this order and does not offer the caster a choice. Choosing another simultaneous-effect order is unsupported; omitting an otherwise required save does not implement that choice.

## A181: A creature made to move goes as far as the table says it can, or stays where it is

**Assumption:** When Command, Dissonant Whispers, Fear, or Turn Undead compels movement (A96, A116), the table supplies the route; if space is shorter than available movement, the creature moves as far as it can (for Command's Flee, the table indicates the route can go no farther). When the table rules it has nowhere to go, it stays put and:

- Command's Flee and Turn Undead still end its turn.
- Fear takes no Dash action and leaves the rest of the turn to the creature (A116).
- Dissonant Whispers still uses its Reaction (as when Speed is 0).
- Command's Approach finishes without ending the turn (including when the target already starts within 5 feet of the caster, since the turn ends only upon moving there).

**Rules basis / gap:** `spells.md`, "Command" and "Dissonant Whispers" leave silent what happens when a target cannot move or is already within 5 feet. The model enforces only what the text requires: Approach ends the turn only upon moving within 5 feet, Flee consumes the turn, and Dissonant Whispers spends the Reaction on the attempt.

### Conditions, Hazards, Hit Points, Death, and Revival

## A72: Damage that Temporary Hit Points absorb at 0 Hit Points

**Assumption:** A creature at 0 Hit Points that takes damage suffers a Death Saving Throw failure (two for a Critical Hit) even when Temporary Hit Points absorb all of it, loses Stable status if Stable, and dies if the full damage equals or exceeds its Hit Point maximum; Temporary Hit Points are still deducted first.

**Rules basis / gap:** `playing-the-game.md`, "Damage at 0 Hit Points" and "Lose Temporary Hit Points First" treat Temporary Hit Point–absorbed damage as damage taken, and unlike "Massive Damage" (which tests leftover damage when dropping to 0), the at-0 rule tests "the damage" without specifying this interaction.

## A80: Exhaustion leaves Passive Perception, and only returning to life changes its level in a battle

**Assumption:** Exhaustion penalizes D20 Test rolls (attack rolls, saving throws including Death Saving Throws, and ability checks), but does not alter Passive Perception. Aside from suffocation rules (A183), a creature keeps its starting Exhaustion level throughout battle except for losing 1 level upon returning to life from death.

**Rules basis / gap:** `rules-glossary.md`, "Exhaustion" penalizes D20 Tests and makes level 6 fatal, and "Dead" removes 1 level on revival, without stating whether roll penalties adjust Passive Perception scores or how Exhaustion-6 death enters combat.

**Implementation limit:** A Character Sheet at Exhaustion level 6 is refused at battle handoff because death from Exhaustion has no modeled starting battle lifecycle state; no other battle procedure adds or removes Exhaustion levels.

## A82: Each Stunning Strike halves a creature's Speed

**Assumption:** Succeeding on saves against multiple Stunning Strikes (from different monks) stacks each halving multiplicatively while active (e.g., 40 feet becomes 10 feet under two); when one ends, the other still halves Speed.

**Rules basis / gap:** `classes.md`, "Stunning Strike" halves Speed on a successful save with no overlap cap, and `spells.md`, "Combining Spell Effects" covers only spells (unlike features such as Hamstring Blow or Slow that explicitly cap overlap).

## A83: A condition a creature becomes immune to is suppressed, not ended

**Assumption:** When a creature that already has a condition gains Immunity to it, the condition stops affecting the creature while the Immunity lasts and resumes when the Immunity ends if nothing ended it meanwhile. Immunity already present at application time prevents the condition from being applied at all.

**Rules basis / gap:** `rules-glossary.md`, "Immunity" states an immune condition has no effect, and "Condition" delegates ending to specific rules, without stating whether gaining Immunity terminates an existing condition.

## A104: A drain counts all the damage taken, and a character it kills keeps it

**Assumption:** A Hit Point maximum drain equal to "damage taken" (e.g., Harm) counts damage after Resistance and Vulnerability, including damage absorbed by Temporary Hit Points (A72) and uncapped by remaining Hit Points; a typed drain (e.g., Clay Golem's Acid Slam) counts only that type, with whole-damage reductions shared across types (A43). Damage applies first—so Massive Damage and 0-Hit-Point checks use the pre-drain maximum—and current Hit Points above the new maximum drop to it. A drain floor ("can't reduce below 1") is measured against the current maximum including temporary increases such as Aid; if that increase later ends and the maximum reaches 0, the creature dies and its sheet keeps no more reduction than its own maximum. A character killed by a drain reaching 0 maximum keeps the full reduction on its sheet (so a 1-Hit-Point revival such as Raise Dead cannot revive it until the reduction is removed); Reincarnate forms a new body without the old body's drain, clearing the reduction.

**Rules basis / gap:** `playing-the-game.md`, "Hit Point Maximum of 0" and `spells.md`, "Harm", "Aid", "Raise Dead", and "Reincarnate" do not state whether Temporary Hit Point–absorbed damage counts for a drain, whether floors include temporary maximum boosts, or whether death preserves a drain. Persisting the drain on the dead sheet (where Greater Restoration cannot target an object) and clearing it on Reincarnate's new body are explicit owner rulings.

## A108: Maximized healing changes only the dice rolled for the healing

**Assumption:** Under Beacon of Hope, each die rolled to heal the target counts as its maximum value before adding normal modifiers, while diceless healing is unchanged (Vampiric Touch's half-damage heal, Preserve Life shares, Disciple of Life or Blessed Healer flat Hit Points, and 1 Hit Point from a natural 20 Death Saving Throw). Multi-target healing rolls are still rolled even when every target has Beacon of Hope, with each creature reading the roll for itself.

**Rules basis / gap:** `spells.md`, "Beacon of Hope" grants "the maximum number of Hit Points possible from any healing" without stating whether maximization reaches back to upstream rolls like Vampiric Touch's damage; the model stops at healing dice themselves.

## A124: A wound that loses Hit Points each turn

**Assumption:** A turn-start Hit Point loss wound (e.g., Bearded Devil's Infernal Glaive) follows these rules:

- **Not damage:** The Hit Point loss bypasses Temporary Hit Points, Resistance, and damage reductions, triggers no Concentration save, wakes no one, and cannot cause Massive Damage instant death; dropping to 0 Hit Points still triggers 0-Hit-Point responses (Death Ward, Relentless Endurance).
- **At 0 Hit Points and rolling:** A creature at 0 Hit Points loses none, suffers no Death Saving Throw failure, and triggers no roll, while remaining wounded. Otherwise, the table rolls 1d10 each turn regardless of whether the attack's damage was rolled or printed.
- **Stacking and persistence:** A creature holds at most one infernal wound (making no Glaive save while wounded), and the wound persists if the inflicting devil leaves battle.
- **Closing the wound:** "After a spell restores Hit Points" requires actual Hit Points regained from a spell (direct healing, Vampiric Touch's spell-damage healing, Aura of Life's 1 Hit Point); a spell restoring none (full Hit Points or healing blocked), Aid's maximum increase, class features, potions, and magic item charges leave it open. Stanching takes a full Action (not Utilize), relies on the table for 5-foot adjacency, and cannot target a dead creature.

**Rules basis / gap:** `monsters-A-Z.md`, "Bearded Devil" specifies "loses 5 (1d10) Hit Points" rather than "takes ... damage", while `playing-the-game.md`, "Lose Temporary Hit Points First" and "Damage at 0 Hit Points" and `rules-glossary.md`, "Concentration" and "Resistance" all govern damage, leaving non-damage Hit Point loss interactions unspecified.

## A126: A revival's minute is ten rounds from the turn the creature died on

**Assumption:** Revivify's "within the last minute" window runs from the turn the creature died on through the same Initiative slot ten rounds later (inclusive), dated to the active turn when death occurred (so dying to one's own Death Saving Throw is dated to one's own turn); that Initiative slot still counts if its occupant leaves battle. A creature already dead when entering battle cannot be revived in battle because its death time is unknown.

- **Spirit refusal and restoration:** The table answers for the spirit when the caster touches the target; refusal leaves the creature dead while still expending the Action, spell slot, and component. On consent, Hit Points are set rather than regained (bypassing anti-healing effects), 0-Hit-Point Unconscious ends, Death Saving Throws reset, and other conditions (such as Prone) persist. A creature at 0 Hit Point maximum cannot be revived (A104); old-age death, missing body parts, and diamond consumption are table rulings.
- **Attunement in battle:** Attunements ended by death immediately stop granting item benefits in battle (including ability-setting calculations), remain ended upon revival, and settle back to the Character Sheet.

**Rules basis / gap:** `spells.md`, "Revivify", `rules-glossary.md`, "Dead", and `playing-the-game.md`, "The Order of Combat" define a ~6-second round and allow spirit refusal, without specifying which tenth-round turn closes the minute or when during casting refusal occurs and whether resources are spent.

**Implementation limit:** Removing item Attunement benefits on death relies on the character's admitted item facts and is not a general rebuild for mid-battle equipment changes.

## A144: What burning means for a creature

**Assumption:** Burning inflicted by an attack (e.g., Fire Elemental's Burn, Magmin's Touch) follows these rules:

- **Non-stacking and persistence:** Burning is binary—additional ignitions do not stack the 1d4 start-of-turn Fire damage. It has no duration, continues at 0 Hit Points and after the igniter leaves battle, and its later damage is sourceless (neither ending attacker-damage effects nor attributing a 0-Hit-Point drop to any creature). A Fire-immune creature can burn while taking 0 damage.
- **Extinguishing:** Extinguishing takes a full Action. A creature already Prone or with Speed 0 can still do it (the Speed-0 Prone limit applies only to free dropping during movement), while a creature immune to Prone cannot. Dousing, submerging, suffocating, and external help are table rulings.
- **Objects:** The table rules whether a targeted object is flammable and worn or carried; battle notes ignition and the table tracks subsequent object damage.

**Rules basis / gap:** `rules-glossary.md`, "Burning [Hazard]" deals 1d4 Fire damage at turn start and lets a creature drop Prone and roll to extinguish, without addressing multiple fires, damage attribution, already-Prone or Speed-0/Prone-immune creatures, external dousing, or objects lacking turns.

## A157: A Hydra's heads

**Assumption:** For Multiple Heads and Reactive Heads (the Hydra):

- **Head loss:** At most one head dies per turn (any creature's turn, tracked per turn) once damage taken on that turn reaches 25, however far past 25 it goes. Damage absorbed by Temporary Hit Points counts; damage prevented by Immunity or Resistance does not.
- **Death and revival:** Losing its last head kills the Hydra regardless of remaining Hit Points; battle records it at 0 Hit Points and treats it as dropped to 0. Death Ward does not prevent headless death (if the same damage would also drop it to 0 Hit Points, Death Ward answers the drop and ends, and the Hydra still dies). Returned to life, it regains that head while other severed heads stay dead until regrown.
- **Regrowth:** "Since its last turn" runs from the end of its previous turn (or battle start) to the end of the turn now ending; other end-of-turn damage settles before regrowth. Fire damage blocks regrowth only if the Hydra actually took some, and blocked heads do not regrow on a later turn. Regrowing heads restores 20 Hit Points once per regrowth event (not per head), and none if healing is blocked.
- **Multiattack and Opportunity Attacks:** Multiattack makes one Bite per head present when the Action is taken (mid-sequence head loss does not remove Bites). One provoking movement can trigger multiple Opportunity Attacks (one per available Reaction, spending head-granted extra Reactions before the ordinary Reaction; extra Reactions refresh at turn start). Once the provoking creature is dead or Unconscious, it no longer leaves reach, preventing further Opportunity Attacks from the Hydra and any other provoked creature.

**Rules basis / gap:** `monsters-A-Z.md`, "Hydra", `spells.md`, "Death Ward", `rules-glossary.md`, "Opportunity Attacks" and "Unconscious", and `playing-the-game.md`, "Falling Unconscious" leave silent whether 50+ damage severs two heads, how headless death interacts with Death Ward and revival, whether regrowth heals per head, and whether dropping a moving creature halts pending Opportunity Attacks. Multiple Opportunity Attacks against one provoker follow the Sage Advice Compendium reading for the same trait.
