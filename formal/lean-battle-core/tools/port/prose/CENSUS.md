# Census of the prose

Written by `tools/port/prose/census.py`. Do not edit.

## Entries, and why the production content leaves them as text

| List | Reason | Entries |
|---|--:|--:|
| actions | unsupported_action_shape | 179 |
| actions | unsupported_procedure_family | 20 |
| bonusActions | unsupported_action_shape | 47 |
| bonusActions | unsupported_procedure_family | 11 |
| reactions | unsupported_action_shape | 17 |
| reactions | unsupported_procedure_family | 7 |
| legendaryActions | unsupported_action_shape | 82 |
| traits | none given: a trait has no such field | 225 |

## How regular it is

A template is a sentence without its numbers, dice, damage types, conditions, sizes, abilities, spells and names. An entry is covered
if all its sentences are among the k most frequent templates of its list.

| List | Entries | Templates | used once | top 5 | top 10 | top 20 | top 50 | top 100 |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| actions | 199 | 286 | 214 | 16 (8 %) | 18 (9 %) | 41 (20 %) | 80 (40 %) | 110 (55 %) |
| bonusActions | 58 | 87 | 71 | 6 (10 %) | 11 (18 %) | 16 (27 %) | 34 (58 %) | 58 (100 %) |
| reactions | 24 | 38 | 31 | 10 (41 %) | 11 (45 %) | 15 (62 %) | 24 (100 %) | 24 (100 %) |
| legendaryActions | 82 | 46 | 20 | 32 (39 %) | 44 (53 %) | 60 (73 %) | 82 (100 %) | 82 (100 %) |
| traits | 225 | 197 | 134 | 59 (26 %) | 69 (30 %) | 99 (44 %) | 130 (57 %) | 171 (76 %) |
| all but traits | 363 | 430 | 313 | 5 (1 %) | 37 (10 %) | 67 (18 %) | 123 (33 %) | 169 (46 %) |
| all | 588 | 621 | 444 | 36 (6 %) | 56 (9 %) | 102 (17 %) | 183 (31 %) | 267 (45 %) |

The 40 most frequent templates of actions, Bonus Actions, Reactions and legendary actions:

| Template | Entries |
|---|--:|
| `The @ makes N NAME attacks.` | 39 |
| `Saving Throw: DC N, N creature the @ can see within N feet.` | 28 |
| `Failure: DICE TYPE damage.` | 23 |
| `Saving Throw: DC N, each creature in a N-foot Cone.` | 23 |
| `The @ can't take this action again until the start of its next turn.` | 22 |
| `Failure or Success: The @ can't take this action again until the start of its next turn.` | 19 |
| `The @ moves up to half its Speed, and it makes N NAME attack.` | 19 |
| `Attack Roll: +N, reach N ft.` | 15 |
| `It can replace N attack with a use of NAME.` | 15 |
| `Success: Half damage.` | 13 |
| `The @ uses NAME to cast SPELL (level N version).` | 13 |
| `After N minute, it succeeds automatically.` | 12 |
| `Any equipment it is wearing or carrying isn't transformed.` | 12 |
| `Success: Half damage only.` | 11 |
| `Response: The @ adds N to its AC against that attack, possibly causing it to miss.` | 8 |
| `Trigger: The @ is hit by a melee attack roll while holding a weapon.` | 8 |
| `Saving Throw: DC N, N SIZE or smaller creature the @ can see within N feet.` | 8 |
| `Hit: DICE TYPE damage.` | 8 |
| `The @ makes N attacks, using NAME or NAME in any combination.` | 8 |
| `It can replace N attack with a NAME attack.` | 8 |
| `The @ uses NAME to cast SPELL.` | 7 |
| `The @ makes N NAME attacks and uses NAME.` | 7 |
| `It can replace N attack with a use of NAME to cast SPELL (level N version).` | 6 |
| `Saving Throw: DC N, each creature in a N-foot-radius Sphere centered on a point the @ can see within N feet.` | 6 |
| `Saving Throw: DC N.` | 6 |
| `Its game statistics, other than its size, are the same in each form.` | 6 |
| `Hit: DICE TYPE damage plus DICE TYPE damage.` | 6 |
| `The @ jumps up to N feet by spending N feet of movement.` | 5 |
| `If the target is a CTYPE, it is subjected to the following effect.` | 5 |
| `Success: The target is immune to this @'s curse for N hours.` | 5 |
| `Failure: The target is cursed.` | 5 |
| `Failure: The target has the COND condition until the end of its next turn, at which point it repeats the save.` | 4 |
| `This effect ends for the target if it takes damage or a creature within N feet of it takes an action to wake it.` | 4 |
| `Failure: The target is pushed up to N feet straight away from the @ and has the COND condition.` | 4 |
| `This effect lasts until the end of its next turn.` | 4 |
| `Failure: The target can't take Reactions; its Speed is halved; and it can take either an action or a Bonus Action on its turn, not both.` | 4 |
| `Saving Throw: DC N, each creature that isn't currently affected by this breath in a N-foot Cone.` | 4 |
| `It repeats the save at the end of each of its turns, ending the effect on itself on a success.` | 4 |
| `Failure: The target has Disadvantage on ABILITY-based DN Tests and subtracts DICE from its damage rolls.` | 4 |
| `Second Failure: The target has the COND condition, and it repeats the save at the end of each of its turns, ending the effect on itself on a success.` | 4 |

## The grammar

The same with the named patterns of `grammar.py`, for the entries that they read.

| Patterns | Entries read | of 504 |
|---|--:|--:|
| top 5 | 42 | 8 % |
| top 10 | 104 | 20 % |
| top 20 | 176 | 34 % |
| top 30 | 218 | 43 % |
| top 50 | 256 | 50 % |
| top 102 | 305 | 60 % |

| Pattern | Entries |
|---|--:|
| saving throw | 106 |
| targets of a save | 100 |
| damage | 69 |
| so many attacks | 63 |
| may replace an attack | 45 |
| condition | 44 |
| not again this round | 38 |
| moves | 38 |
| makes one attack | 29 |
| half damage | 22 |
| uses Spellcasting | 22 |
| and uses | 18 |
| attack roll | 14 |
| repeats the save each turn | 12 |
| the same numbers in each shape | 12 |
| takes another shape | 12 |
| minute at most | 11 |
| curse | 10 |
| casts with numbers of its own | 9 |
| casts as Spellcasting does | 9 |
| immune for a day | 9 |
| one repeated save | 8 |
| pushed | 8 |
| hit by a melee attack | 8 |
| parries | 8 |
| grapple | 8 |
| so many attacks in any combination | 8 |
| jumps | 5 |
| lycanthropy | 5 |
| then a save | 5 |
| damage or waking ends it | 4 |
| slowing breath lasts | 4 |
| slowing breath | 4 |
| weakening breath | 4 |
| condition while grappled | 4 |
| if the target is small enough | 4 |
| maximum goes down | 4 |
| slower | 3 |
| or other attacks | 3 |
| first condition | 3 |
| one repeated save, if it lasts | 3 |
| instead of the first condition | 3 |
| condition while another lasts | 3 |
| takes a standard action | 3 |
| if the target is a creature | 3 |
| worse saves for Concentration | 2 |
| a die off its rolls | 2 |
| lower Armor Class | 2 |
| Speed 0 | 2 |
| sees itself | 2 |
| armor corrodes | 2 |
| water does not protect | 2 |
| until the web is destroyed | 2 |
| after damage to somebody Bloodied | 2 |
| cursed: rests | 2 |
| uses another action | 2 |
| cursed: no healing | 2 |
| turns to dust | 2 |
| cursed: the maximum, by the day | 2 |
| stable and paralyzed instead of dying | 2 |
| Exhaustion | 2 |
| looks older | 2 |
| the source heals as much | 2 |
| rises later | 2 |
| gains memories | 1 |
| leaps onto somebody | 1 |
| tramples | 1 |
| each creature on its way | 1 |
| condition while the chain holds | 1 |
| conjures a chain | 1 |
| pushes or pulls | 1 |
| the chain disappears | 1 |
| somebody starts its turn near | 1 |
| cannot use while a condition lasts | 1 |
| and may cast | 1 |
| war cry | 1 |
| hurls something | 1 |
| list of spells | 1 |
| dies | 1 |
| body absorbed | 1 |
| damage of the chosen type | 1 |
| damage while grappled | 1 |
| moves away | 1 |
| cursed: conditions | 1 |
| everybody around takes damage | 1 |
| sheds light | 1 |
| strikes back after a miss | 1 |
| three attacks or a use twice | 1 |
| damage otherwise | 1 |
| drops at few Hit Points | 1 |
| hides in the dark | 1 |
| teleports first | 1 |
| somebody rolls | 1 |
| adds to the roll | 1 |
| reads the mind | 1 |
| hit by a ranged attack | 1 |
| less damage, or none and back | 1 |
| worse rolls while Deafened | 1 |
| its shield | 1 |
| shields somebody | 1 |
| holy water ends it | 1 |
| damage while a condition lasts | 1 |

## What becomes of the entries

| List | in Lean | read, a Lean word is missing | a sentence is not read | read in two ways | numbers do not fit | all |
|---|--:|--:|--:|--:|--:|--:|
| actions | 107 | 62 | 29 | 0 | 1 | 199 |
| bonusActions | 30 | 14 | 14 | 0 | 0 | 58 |
| reactions | 13 | 1 | 10 | 0 | 0 | 24 |
| legendaryActions | 40 | 38 | 4 | 0 | 0 | 82 |
| **all** | 190 | 115 | 57 | 0 | 1 | 363 |

### Missing words

`Alone`: entries that need nothing else.

| Word | Entries | Alone | Such as |
|---|--:|--:|--:|
| `procedure:shape_shift` | 12 | 12 | doppelganger: Shape-Shift; imp: Shape-Shift; mimic: Shape-Shift |
| `effect:a modifier of some rolls for a while` | 9 | 9 | adult_black_dragon: Cloud of Insects; adult_copper_dragon: Giggling Magic; adult_gold_dragon: Weakening Breath |
| `action:immune to this creature's effect only` | 8 | 3 | cloaker: Moan; ghost: Horrific Visage; mummy: Dreadful Glare |
| `duration:the end of the target's next turn, from a legendary action` | 6 | 6 | adult_brass_dragon: Scorching Sands; adult_bronze_dragon: Thunderclap; adult_white_dragon: Freezing Burst |
| `target:who has a condition from this creature` | 5 | 5 | aboleth: Consume Memories; chuul: Paralyzing Tentacles; glabrezu: Pummel |
| `cast:fear, which has no translation` | 5 | 5 | adult_black_dragon: Frightful Presence; adult_white_dragon: Frightful Presence; ancient_black_dragon: Frightful Presence |
| `duration:the end of a turn, counted from another turn than its own` | 5 | 5 | adult_bronze_dragon: Guiding Light; adult_gold_dragon: Guiding Light; ancient_bronze_dragon: Guiding Light |
| `effect:an action or a Bonus Action, not both` | 5 | 5 | adult_copper_dragon: Slowing Breath; ancient_copper_dragon: Slowing Breath; copper_dragon_wyrmling: Slowing Breath |
| `field:attack_roll.onlyInForm` | 5 | 0 | werebear: Bite (Bear or Hybrid Form Only); wereboar: Gore (Boar or Hybrid Form Only); wererat: Bite (Rat or Hybrid Form Only) |
| `cast:scorching_ray, which has no translation` | 4 | 4 | adult_brass_dragon: Blazing Light; adult_red_dragon: Fiery Rays; ancient_brass_dragon: Blazing Light |
| `cast:mind_spike, which has no translation` | 4 | 4 | adult_copper_dragon: Mind Jolt; adult_green_dragon: Mind Invasion; ancient_copper_dragon: Mind Jolt |
| `cast:command, which has no translation` | 4 | 4 | adult_red_dragon: Commanding Presence; ancient_red_dragon: Commanding Presence; mummy_lord: Dread Command |
| `multiattack:a choice between two sets of attacks` | 4 | 4 | barbed_devil: Multiattack; clay_golem: Multiattack; medusa: Multiattack |
| `onHit:dies at 0 Hit Points` | 3 | 1 | gibbering_mouther: Bite; mummy: Rotting Fist; mummy_lord: Rotting Fist |
| `cast:shatter, which has no translation` | 2 | 2 | adult_blue_dragon: Sonic Boom; ancient_blue_dragon: Sonic Boom |
| `effect:armor class for a while` | 2 | 2 | adult_green_dragon: Noxious Miasma; ancient_green_dragon: Noxious Miasma |
| `onHit:armor gets worse` | 2 | 2 | black_pudding: Dissolving Pseudopod; gray_ooze: Pseudopod |
| `effect:create_object` | 2 | 2 | ettercap: Web Strand (Recharge 5–6); giant_spider: Web |
| `guard:size of the target after a save` | 2 | 2 | giant_ape: Boulder Toss; gladiator: Shield Bash |
| `trigger:after damage to a creature that is Bloodied` | 2 | 2 | giant_hyena: Rampage; gnoll_warrior: Rampage (1/Day) |
| `procedure:spellcasting(resources)` | 2 | 2 | ice_devil: Ice Wall (Recharge 6); stone_golem: Slow |
| `effect:prevent_hit_point_regain` | 2 | 0 | mummy: Rotting Fist; mummy_lord: Rotting Fist |
| `onHit:Stable instead of dying` | 2 | 2 | phase_spider: Bite; vampire_familiar: Umbral Dagger |
| `effect:exhaustion` | 2 | 2 | sphinx_of_lore: Weight of Years; sphinx_of_valor: Weight of Years |
| `target:one of several conditions, or willing` | 2 | 2 | vampire: Bite (Bat or Vampire Form Only); vampire_spawn: Bite |
| `multiattack:a use of Consume Memories, which has no translation` | 1 | 1 | aboleth: Multiattack |
| `multiattack:a use of Paralyzing Tentacles, which has no translation` | 1 | 1 | chuul: Multiattack |
| `multiattack:an attack without a translation (Slam)` | 1 | 1 | doppelganger: Multiattack |
| `damageType:chosen_with_the_stat_block` | 1 | 1 | half_dragon: Dragon's Breath (Recharge 5–6) |
| `multiattack:an attack without a translation (Ice Spear)` | 1 | 1 | ice_devil: Multiattack |
| `effect:no Verbal spells` | 1 | 1 | invisible_stalker: Vortex |
| `multiattack:an attack without a translation (Rotting Fist)` | 1 | 1 | mummy: Multiattack |
| `multiattack:an attack without a translation (Bite)` | 1 | 1 | phase_spider: Multiattack |
| `reaction:ac_against_the_attack+attack_if_it_missed` | 1 | 1 | pirate_captain: Riposte |
| `multiattack:an attack without a translation (Tentacle)` | 1 | 1 | roper: Multiattack |
| `multiattack:a use of Antennae, which has no translation` | 1 | 1 | rust_monster: Multiattack |
| `guard:Hit Points of the target` | 1 | 1 | sea_hag: Death Glare |
| `nothing of it: Hide, which is not in the model` | 1 | 1 | shadow: Shadow Stealth |
| `multiattack:a use of Roar, which has no translation` | 1 | 1 | sphinx_of_valor: Multiattack |
| `field:save_gate.autoFailIfTarget` | 1 | 1 | sprite: Heart Sight |
| `nothing of it: casting dominate_person, which has no translation` | 1 | 1 | succubus: Charm |
| `multiattack:a use of Charm, which has no translation` | 1 | 1 | succubus: Multiattack |
| `multiattack:a use of Bite (Bat or Vampire Form Only), which has no translation` | 1 | 1 | vampire: Multiattack (Vampire Form Only) |
| `multiattack:an attack without a translation (Umbral Dagger)` | 1 | 1 | vampire_familiar: Multiattack |
| `multiattack:a use of Bite, which has no translation` | 1 | 1 | vampire_spawn: Multiattack |
| `field:save_gate.autoSuccessIfTarget` | 1 | 1 | vrock: Stunning Screech |

### Entries that are not read

The first sentence or part that no pattern takes, or the numbers that do not fit.

| Entry |  | What |
|---|--:|--:|
| aboleth / Dominate Mind (2/Day) | unparsed | The target has the Charmed condition until the aboleth dies or is on a different plane of existence from the target. |
| aboleth / Psychic Drain | unparsed | If the aboleth has at least one creature Charmed or Grappled, it uses Consume Memories and regains 5 (1d10) Hit Points. |
| adult_gold_dragon / Banish | unparsed | 10 (3d6) Force damage, and the target has the Incapacitated condition and is transported to a harmless demiplane until the start of the dragon's next turn, at which point it reappears in an unoccupied space of the dragon's choice within 120 feet of the dragon. |
| ancient_gold_dragon / Banish | unparsed | 24 (7d6) Force damage, and the target has the Incapacitated condition and is transported to a harmless demiplane until the start of the dragon's next turn, at which point it reappears in an unoccupied space of the dragon's choice within 120 feet of the dragon. |
| behir / Swallow | unparsed | Grappled by the behir (the behir can have only one creature swallowed at a time) |
| black_pudding / Split | unparsed | While the pudding is Large or Medium and has 10+ Hit Points, it becomes Bloodied or is subjected to Lightning or Slashing damage. |
| darkmantle / Darkness Aura (1/Day) | unparsed | Magical Darkness fills a 15-foot Emanation originating from the darkmantle. |
| djinni / Create Whirlwind | unparsed | The djinni conjures a whirlwind at a point it can see within 120 feet. |
| erinyes / Entangling Rope (Requires Magic Rope) | unparsed | 14 (4d6) Force damage, and the target has the Restrained condition until the rope is destroyed, the erinyes uses a Bonus Action to release the target, or the erinyes uses Entangling Rope again. |
| gelatinous_cube / Engulf | unparsed | The cube moves up to its Speed without provoking Opportunity Attacks. |
| ghost / Etherealness | unparsed | The ghost is visible on the Material Plane while on the Border Ethereal and vice versa, but it can't affect or be affected by anything on the other plane. |
| ghost / Possession (Recharge 6) | unparsed | The target is possessed by the ghost; the ghost disappears, and the target has the Incapacitated condition and loses control of its body. |
| giant_frog / Swallow | unparsed | The frog swallows a Small or smaller target it is grappling. |
| giant_octopus / Ink Cloud | unparsed | The octopus takes damage while underwater. |
| giant_toad / Swallow | unparsed | The toad swallows a Medium or smaller target it is grappling. |
| goblin_boss / Redirect Attack | unparsed | A creature the goblin can see makes an attack roll against it. |
| harpy / Luring Song | unparsed | The harpy sings a magical melody, which lasts until the harpy's Concentration ends on it. |
| horned_devil / Infernal Tail | unparsed | 10 (1d8 + 6) Necrotic damage, and the target receives an infernal wound if it doesn't have one. |
| ice_devil / Ice Spear | unparsed | Until the end of its next turn, the target can't take a Bonus Action or Reaction, its Speed decreases by 10 feet, and it can move or take one action on its turn, not both. |
| incubus / Nightmare (Recharge 6) | unparsed | If the target has 20 Hit Points or fewer, it has the Unconscious condition for 1 hour, until it takes damage, or until a creature within 5 feet of it takes an action to wake it. |
| kraken / Fling | unparsed | The kraken throws a Large or smaller creature Grappled by it to a space it can see within 60 feet of itself that isn't in the air. |
| kraken / Swallow | unparsed | Grappled by the kraken (it can have up to four creatures swallowed at a time) |
| mummy_lord / Whirlwind of Sand | unparsed | The mummy is hit by an attack roll. |
| nalfeshnee / Horror Nimbus (Recharge 5–6) | unparsed | 28 (8d6) Psychic damage, and the target has the Frightened condition for 1 minute, until it takes damage, or until it ends its turn with the nalfeshnee out of line of sight. |
| nalfeshnee / Pursuit | unparsed | Another creature the nalfeshnee can see ends its move within 120 feet of the nalfeshnee. |
| night_hag / Nightmare Haunting (1/Day; Requires Soul Bag) | unparsed | While on the Ethereal Plane, the hag casts Dream, using the same spellcasting ability as Spellcasting. |
| nightmare / Ethereal Stride | unparsed | The nightmare and up to three willing creatures within 5 feet of it teleport to the Ethereal Plane from the Material Plane or vice versa. |
| ochre_jelly / Split | unparsed | While the jelly is Large or Medium and has 10+ Hit Points, it becomes Bloodied or is subjected to Lightning or Slashing damage. |
| octopus / Ink Cloud | unparsed | A creature ends its turn within 5 feet of the octopus while underwater. |
| phase_spider / Ethereal Jaunt | unparsed | The spider teleports from the Material Plane to the Ethereal Plane or vice versa. |
| pit_fiend / Hellfire Spellcasting | unparsed | The pit fiend casts Fireball (level 5 version) twice, requiring no Material components and using Charisma as the spellcasting ability (spell save DC 21). |
| pseudodragon / Sting | unparsed | Failure by 5 or More: While Poisoned, the target also has the Unconscious condition, which ends early if the target takes damage or a creature within 5 feet of it takes an action to wake it. |
| purple_worm / Swallow | unparsed | Grappled by the worm (it can have up to three creatures swallowed at a time) |
| remorhaz / Swallow | unparsed | Grappled by the remorhaz (it can have up to two creatures swallowed at a time) |
| roc / Swoop | unparsed | If the roc has a creature Grappled, the roc flies up to half its Fly Speed without provoking Opportunity Attacks and drops that creature. |
| roper / Tentacle | unparsed | The tentacle can be damaged, freeing a creature it has Grappled when destroyed (AC 20, HP 10, Immunity to Poison and Psychic damage). |
| rust_monster / Antennae | unparsed | The rust monster targets one nonmagical metal object—armor or a weapon—worn or carried by a creature within 5 feet of itself. |
| rust_monster / Destroy Metal | unparsed | The rust monster touches a nonmagical metal object within 5 feet of itself that isn't being worn or carried. |
| rust_monster / Reflexive Antennae | unparsed | An attack roll hits the rust monster. |
| sea_hag / Illusory Appearance | unparsed | The hag casts Disguise Self, using Constitution as the spellcasting ability (spell save DC 13). |
| shadow / Draining Swipe | unparsed | 5 (1d6 + 2) Necrotic damage, and the target's Strength score decreases by 1d4. |
| shambling_mound / Engulf | unparsed | The target is pulled into the shambling mound's space and has the Grappled condition (escape DC 14). |
| shield_guardian / Protection | unparsed | An attack roll hits the wearer of the guardian's amulet while the wearer is within 5 feet of the guardian. |
| shrieker_fungus / Shriek | unparsed | A creature or a source of Bright Light moves within 30 feet of the shrieker. |
| solar / Slaying Bow | unparsed | If the creature has 100 Hit Points or fewer, it dies. |
| sphinx_of_valor / Roar | unparsed | the entry goes on in a list |
| tarrasque / Swallow | unparsed | Grappled by the tarrasque (it can have up to six creatures swallowed at a time) |
| tarrasque / World-Shaking Movement | unparsed | At the end of this movement, the tarrasque creates an instantaneous shock wave in a 60-foot Emanation originating from itself. |
| treant / Animate Trees | unparsed | The treant magically animates up to two trees it can see within 60 feet of itself. |
| unicorn / Spellcasting | mismatch | 1/Day Each: the record has the resources [{'limit': {'kind': 'daily', 'uses': 3}, 'ordinal': 1, 'ownership': 'shared'}] |
| unicorn / Unicorn's Blessing | unparsed | The unicorn touches another creature with its horn and casts Cure Wounds or Lesser Restoration on that creature, using the same spellcasting ability as Spellcasting. |
| vampire / Charm | unparsed | The vampire casts Charm Person, requiring no spell components and using Charisma as the spellcasting ability (spell save DC 17), and the duration is 24 hours. |
| vampire / Shape-Shift | unparsed | If the vampire isn't in sunlight or running water, it shape-shifts into a Tiny bat (Speed 5 ft., Fly Speed 30 ft.) or a Medium cloud of mist (Speed 5 ft., Fly Speed 20 ft. [hover]), or it returns to its vampire form. |
| water_elemental / Whelm | unparsed | Until the grapple ends, the target has the Restrained condition, is suffocating unless it can breathe water, and takes 9 (2d8) Bludgeoning damage at the start of each of the elemental's turns. |
| weretiger / Prowl (Tiger or Hybrid Form Only) | unparsed | At the end of this movement, the weretiger can take the Hide action. |
| will_o_wisp / Consume Life | unparsed | one living creature the wisp can see within 5 feet that has 0 Hit Points |
| will_o_wisp / Vanish | unparsed | The wisp and its light have the Invisible condition until the wisp's Concentration ends on this effect, which ends early immediately after the wisp makes an attack roll or uses Consume Life. |
| wraith / Create Specter | unparsed | The wraith targets a Humanoid corpse within 10 feet of itself that has been dead for no longer than 1 minute. |

### Numbers that are not what the formula says

The production text is that of the SRD, so these are the SRD's own.

| Entry |  |  |
|---|--:|--:|
| adult_bronze_dragon / legendaryActions / Thunderclap |  | save DC 17 is 8 + 5 + none of the modifiers [7, 0, 6, 3, 2, 5] |
| ancient_white_dragon / legendaryActions / Freezing Burst |  | save DC 20 is 8 + 6 + none of the modifiers [8, 0, 8, 0, 1, 4] |
| bulette / actions / Deadly Leap |  | `Half damage.` without `only`, and a failure does more than damage |
| sphinx_of_valor / legendaryActions / Weight of Years |  | save DC 16 is 8 + 6 + none of the modifiers [6, 0, 5, 3, 6, 4] |
| swarm_of_ravens / actions / Cacophony |  | save DC 10 is 8 + 2 + none of the modifiers [-2, 2, 1, -3, 1, -2] |

## Traits

The text traits are no part of the grammar: `kinds/text_traits.py` reads those that say something, by whole texts, and `traits.json` names those that mean
nothing in a battle. `Texts`: how many different texts stand under the name, with names and numbers taken out.

|  | Traits |
|---|--:|
| outside of the model | 155 |
| in Lean | 37 |
| missing word | 25 |
| cut | 8 |

| Trait | Stat blocks | Texts |  |
|---|--:|--:|--:|
| Amphibious | 31 | 1 | outside of the model |
| Spider Climb | 14 | 2 | outside of the model |
| Water Breathing | 9 | 2 | outside of the model |
| Diabolical Restoration | 7 | 1 | outside of the model |
| Swarm | 7 | 7 | missing word |
| Hold Breath | 6 | 2 | outside of the model |
| Death Burst | 5 | 1 | in Lean |
| Demonic Restoration | 5 | 1 | outside of the model |
| Illumination | 5 | 1 | outside of the model |
| Web Walker | 5 | 2 | outside of the model |
| Amorphous | 4 | 1 | outside of the model |
| Fire Aura | 4 | 4 | in Lean |
| Ice Walk | 4 | 1 | outside of the model |
| Immutable Form | 4 | 1 | outside of the model |
| Incorporeal Movement | 4 | 1 | in Lean |
| Regeneration | 4 | 2 | missing word |
| Siege Monster | 4 | 1 | outside of the model |
| Coven Magic | 3 | 1 | cut |
| Exalted Restoration | 3 | 1 | outside of the model |
| Standing Leap | 3 | 1 | outside of the model |
| Abduct | 2 | 1 | outside of the model |
| Air Form | 2 | 2 | outside of the model |
| Berserk | 2 | 2 | in Lean |
| Corrosive Form | 2 | 2 | in Lean |
| Divine Awareness | 2 | 1 | outside of the model |
| Earth Glide | 2 | 2 | outside of the model |
| Elemental Restoration | 2 | 2 | outside of the model |
| Ethereal Sight | 2 | 2 | outside of the model |
| Fiendish Restoration | 2 | 2 | outside of the model |
| Forbiddance | 2 | 1 | outside of the model |
| Inscrutable | 2 | 1 | outside of the model |
| Lightning Absorption | 2 | 1 | in Lean |
| Mimicry | 2 | 2 | outside of the model |
| Running Leap | 2 | 1 | outside of the model |
| Running Water | 2 | 1 | missing word |
| Stake to the Heart | 2 | 2 | missing word |
| Stench | 2 | 2 | in Lean |
| Sunlight | 2 | 1 | missing word |
| Tunneler | 2 | 1 | outside of the model |
| Undead Fortitude | 2 | 1 | in Lean |
| Vampire Weakness | 2 | 1 | missing word |
| Wishes | 2 | 1 | cut |
| Aberrant Ground | 1 | 1 | outside of the model |
| Acid Absorption | 1 | 1 | in Lean |
| Adhesive | 1 | 1 | missing word |
| Aversion to Fire | 1 | 1 | in Lean |
| Barbed Hide | 1 | 1 | in Lean |
| Beast of Burden | 1 | 1 | outside of the model |
| Bound | 1 | 1 | missing word |
| Celestial Restoration | 1 | 1 | outside of the model |
| Compression | 1 | 1 | outside of the model |
| Confer Fire Resistance | 1 | 1 | cut |
| Death Throes | 1 | 1 | in Lean |
| Draconic Origin | 1 | 1 | outside of the model |
| Eldritch Restoration | 1 | 1 | outside of the model |
| Ephemeral | 1 | 1 | outside of the model |
| Fear Aura | 1 | 1 | in Lean |
| Fire Absorption | 1 | 1 | in Lean |
| Fire Form | 1 | 1 | in Lean |
| Freeze | 1 | 1 | in Lean |
| Gibbering | 1 | 1 | in Lean |
| Heat Aura | 1 | 1 | in Lean |
| Hellish Restoration | 1 | 1 | outside of the model |
| Incubus Form | 1 | 1 | outside of the model |
| Iron Scent | 1 | 1 | outside of the model |
| Jumper | 1 | 1 | outside of the model |
| Limited Amphibiousness | 1 | 1 | outside of the model |
| Loathsome Limbs | 1 | 1 | missing word |
| Magic Rope | 1 | 1 | outside of the model |
| Misty Escape | 1 | 1 | missing word |
| Mucus Cloud | 1 | 1 | in Lean |
| Ooze Cube | 1 | 1 | missing word |
| Probing Telepathy | 1 | 1 | outside of the model |
| Reflective Carapace | 1 | 1 | missing word |
| Sense Magic | 1 | 1 | outside of the model |
| Shark Telepathy | 1 | 1 | cut |
| Shielded Mind | 1 | 1 | outside of the model |
| Soul Bag | 1 | 1 | outside of the model |
| Speak with Beasts and Plants | 1 | 1 | outside of the model |
| Spell Storing | 1 | 1 | cut |
| Spirit Jar | 1 | 1 | outside of the model |
| Succubus Form | 1 | 1 | outside of the model |
| Telepathic Bond | 1 | 1 | outside of the model |
| Training | 1 | 1 | in Lean |
| Transparent | 1 | 1 | outside of the model |
| Treasure Sense | 1 | 1 | outside of the model |
| Troll Spawn | 1 | 1 | outside of the model |
| Undead Restoration | 1 | 1 | outside of the model |
| Vampiric Connection | 1 | 1 | outside of the model |
| Vile Appearance | 1 | 1 | in Lean |
| Water Form | 1 | 1 | outside of the model |
| Water Susceptibility | 1 | 1 | in Lean |
