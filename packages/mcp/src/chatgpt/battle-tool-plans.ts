import { LASTING_EFFECTS_LEFT_TO_TABLE } from "../character-departure.ts";

export const CHATGPT_BATTLE_TOOLS = {
  add_combatant: {
    family: "battleLifecycle",
    description:
      "Add a finalized character or SRD Stat Block to an active Battle using supplied Initiative and combatant details.",
  },
  apply_initiative_swap: {
    family: "battleLifecycle",
    description:
      "During initial Initiative setup, swap an eligible source combatant’s Initiative with a selected willing ally using the supplied ally witness.",
  },
  activate_held_magic_item: {
    family: "battleActions",
    description:
      "Choose an offered held magic item activation, a throw of a worn item's charges or of a magic weapon as a bolt, or the last-charge roll an item owes after casting a spell. Use provide_battle_input for any recipient, target, area, Saving Throw, healing or damage roll, or last-charge roll it requests.",
  },
  attack: {
    family: "battleActions",
    description:
      "Make an admitted attack, including off-hand, companion, unarmed, opportunity, retaliation, readied, and retained spell-weapon attacks; the timing and resources remain engine-owned.",
  },
  begin_flurry: {
    family: "battleActions",
    description:
      "Use when the active combatant chooses its available Flurry of Blows option. Start the extra unarmed-strike sequence; make each offered strike separately with attack.",
  },
  change_weapon_grip: {
    family: "battleActions",
    description:
      "Use when the active combatant changes how it holds its main weapon, in one hand or with both. It costs no action or movement; a two-handed grip needs the other hand free, and the grip sets the weapon's Versatile damage.",
  },
  compelled_drop: {
    family: "battleActions",
    description:
      "Use when a combatant must drop what it is holding because of an active game effect. Apply that combatant's available compelled-drop action.",
  },
  compelled_grovel: {
    family: "battleActions",
    description:
      "Use when an active game effect requires a combatant to fall Prone and end its turn. Start the offered compelled-grovel action.",
  },
  dash: {
    family: "battleActions",
    description:
      "Take Dash at the admitted action cost, including granted Bonus Action costs and their derived riders.",
  },
  decline_reaction: {
    family: "reactions",
    description:
      "Use when the player declines the Reaction currently offered to a combatant. Continue the interrupted game action without spending that Reaction.",
  },
  discover_battle_acts: {
    family: "battleReads",
    description:
      "Read available acts, including the ChatGPT tool for each executable selection.",
  },
  disengage: {
    family: "battleActions",
    description: "Take Disengage at the admitted action cost.",
  },
  disperse_spell_area: {
    family: "events",
    description:
      "Use when the table reports an environmental event that ends an existing spell area, such as strong wind reaching fog or Daylight's sunlight reaching Darkness. Record the offered event and update the affected game effect.",
  },
  dodge: {
    family: "battleActions",
    description: "Take Dodge at the admitted action cost.",
  },
  drop_prone: {
    family: "battleActions",
    description:
      "Use when the active combatant chooses to drop Prone. It costs no action or movement and updates its condition in the saved battle.",
  },
  end_battle: {
    family: "battleLifecycle",
  },
  end_turn: {
    family: "battleActions",
    description:
      "Use when the player ends the active combatant's turn. Advance turn-end effects and request any required rolls or Reaction decisions before moving to the next turn.",
  },
  escape_grapple: {
    family: "battleActions",
    description:
      "Escape an existing grapple, by an attempt or by spending movement when a spell allows it.",
  },
  escape_spell_restraint: {
    family: "battleActions",
    description: "Attempt to escape an existing spell restraint.",
  },
  finalize_initial_initiative_setup: {
    family: "battleLifecycle",
    description:
      "Finalize initial Initiative setup after the chosen Initiative swaps and return the active Battle’s first checkpoint.",
  },
  focus_dash_and_disengage: {
    family: "battleActions",
    description:
      "Use when a combatant chooses its available focus-powered Dash and Disengage option. Start that combined movement action and apply its resource cost.",
  },
  focus_disengage_and_dodge: {
    family: "battleActions",
    description:
      "Use when a combatant chooses its available focus-powered Disengage and Dodge option. Start that combined defensive action and apply its resource cost.",
  },
  grapple: {
    family: "battleActions",
    description: "Attempt to grapple a creature.",
  },
  help_ability_check: {
    family: "battleActions",
    description:
      "Assist a specified ally's next ability check with one of the helper's skill proficiencies.",
  },
  help_attack: {
    family: "battleActions",
    description: "Assist a specified ally attack against a specified enemy.",
  },
  hide: {
    family: "battleActions",
    description:
      "Attempt to hide with the admitted circumstances and action cost.",
  },
  equip_or_unequip_weapon: {
    family: "battleActions",
    description:
      "Use after an Attack action attack made without a weapon change, to draw one owned weapon into a hand slot, or stow or drop a held one, before the action's next attack. A change before an attack rides on the attack act itself.",
  },
  interact_with_object: {
    family: "battleActions",
    description:
      "Use when the active combatant interacts with an object, including picking up its fallen weapon to carry or picking up its fallen selected weapon into a hand. The table rules whether the object needs an action; the engine charges the free object interaction or the Utilize action.",
  },
  move: {
    family: "battleActions",
    description:
      "Move a creature, including readied movement, compulsory approach/flee, and a granted movement-cost replacement; each lane validates its own permissions.",
  },
  multiattack: {
    family: "battleActions",
    description:
      "Use when an installed monster chooses its available Multiattack action. Start the configured attack sequence and request the targets and rolls needed to complete it.",
  },
  read_battle_state: {
    family: "battleReads",
  },
  ready_action: {
    family: "battleActions",
    description:
      "Use when a combatant prepares an available action or movement for a future trigger. Record the chosen response and trigger, then wait for that trigger before releasing the response.",
  },
  deal_reaction_damage: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to deal damage to the creature that damaged the reactor.",
  },
  reduce_ability_check: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to reduce the interrupted ability check.",
  },
  reduce_attack_damage: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to reduce attack damage at its reduction stage.",
  },
  reduce_attack_roll: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to reduce the interrupted attack roll.",
  },
  reduce_damage_roll: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to reduce the interrupted damage roll.",
  },
  reduce_fall_damage: {
    family: "reactions",
    description:
      "Use an admitted Reaction procedure to reduce the reported falling damage.",
  },
  release_grapple: {
    family: "battleActions",
    description:
      "Use when a combatant voluntarily releases a creature it is grappling. Update the selected grapple in the saved battle.",
  },
  remove_combatant: {
    family: "battleLifecycle",
    description: `Remove a selected combatant from an active Battle and return the updated roster, including any linked combatants removed with it. ${LASTING_EFFECTS_LEFT_TO_TABLE}`,
  },
  report_area_departure: {
    family: "events",
    description:
      "Use when the table reports that a creature left an existing spell area. Record the departure and process the exit effects offered by the game engine.",
  },
  report_area_removal: {
    family: "events",
    description:
      "Use when the table reports that an existing spell area was removed. Update any condition or escape effect tied to that area.",
  },
  report_condition_attempt: {
    family: "events",
    description:
      "Use when an effect tries to impose a condition on a creature with an active protective effect. Record the offered attempt so the engine can check that protection.",
  },
  resolve_fall_damage_landing: {
    family: "events",
    description:
      "Use when the table confirms the falling creature has landed. The creature takes the damage of the fall, and the result gives the damage it took and whether it lands Prone.",
  },
  resolve_granted_flight_end: {
    family: "events",
    description:
      "Open the current question about a creature losing its granted Fly Speed. Provide the table's disposition through provide_battle_input.",
  },
  resolve_retaliatory_damage: {
    family: "events",
    description:
      "Resolve the damage a creature's active spell deals back to an attacker that hit it with a melee attack roll. The engine offers it once that attack is over. Provide the damage roll, and the attacker's distance if asked, through provide_battle_input.",
  },
  report_creature_fall: {
    family: "events",
    description:
      "Use when the table reports that a creature starts falling. Record the fall and offer eligible Reactions. Supply reactionSpellTargetFacts from the table, using [] when no qualifying targets exist.",
  },
  report_fire_out: {
    family: "events",
    description:
      "Use when the table rules that the fire on a burning creature goes out because it is doused, submerged, or suffocated. It costs no action.",
  },
  report_monster_detached: {
    family: "events",
    description:
      "Use when the table rules that something, such as teleportation or a push, moved an attached monster and its target apart. It costs neither of them anything.",
  },
  report_linked_defense_separation: {
    family: "events",
    description:
      "Use when the table reports that linked creatures have separated enough to end their shared defensive effect. Record the offered separation event.",
  },
  report_suggested_activity_done: {
    family: "events",
    description:
      "Use when the table rules that a creature has finished the activity a spell such as Suggestion told it to do. The spell ends for that creature. It costs no action.",
  },
  report_possession_attempt: {
    family: "events",
    description:
      "Use when an effect tries to possess a creature with active protection against possession. Record the offered attempt so the engine can check that protection.",
  },
  report_aura_members: {
    family: "events",
    description:
      "Use when the creatures an Emanation aura reaches change: a creature's aura such as Aura of Protection, or a spell's Emanation that moves with its caster such as Spirit Guardians. Report every creature besides the aura's owner that is in the aura and that it reaches: for a creature's aura, each creature that benefits from it, a creature in several Auras of Protection reported for only the one it chooses, and a creature in several auras that all help it, such as Aura of Authority, reported for each; for a spell's Emanation, each creature in it, enemies included, except those the caster chose to leave unaffected. Report none when it reaches no other creature. Report between actions, before a save the aura reaches, and where a creature's move crosses the edge of a spell's Emanation. Also use when the creatures inside a stationary area that wards against creature types change: report every creature inside it, whatever its type, its caster included. For a soundless area, such as Silence's, report every creature entirely inside it.",
  },
  report_light_exposure: {
    family: "events",
    description:
      "Use when a creature whose trait names a light enters or leaves that light: sunlight for a trait such as Sunlight Sensitivity, Bright Light for one such as Light Sensitivity. Report whether the creature is in the light the act names. A battle starts with no creature reported in either, so report it at the start when it already is. Report between actions, before a roll the light changes.",
  },
  report_revealed_illusion: {
    family: "events",
    description:
      "Use when physical interaction reveals that an image such as Major Image's is an illusion, for things can pass through it, or when a creature with Truesight sees it. Report every creature that sees through it: those already reported, those that touched the image or saw something pass through it, and those whose Truesight reaches it. It costs no action.",
  },
  report_ready_trigger: {
    family: "events",
    description:
      "Use when the table confirms that a prepared action's trigger occurred. Record the trigger and offer the eligible readied response.",
  },
  search: {
    family: "battleActions",
    description: "Take the supported Search action.",
  },
  select_stat_block: {
    family: "battleLifecycle",
  },
  shake_awake: {
    family: "battleActions",
    description:
      "Awaken a creature from a supported sleep effect, with the effect-specific admission checked.",
  },
  shove: {
    family: "battleActions",
    description: "Attempt to shove a creature.",
  },
  spend_spell_slot_for_feature_use: {
    family: "battleActions",
    description:
      "Use when the active combatant expends a Spell Slot of the offered level to regain a use of a feature that has none left. It costs no action, once on each of its turns.",
  },
  extinguish_fire: {
    family: "battleActions",
    description:
      "Use when a burning combatant takes an action to extinguish the fire on itself by dropping Prone and rolling on the ground.",
  },
  end_misty_form: {
    family: "battleActions",
    description:
      "Use when a combatant in the form of a misty cloud ends the form on itself and returns to its own: with a Magic action when a spell gave it, or with a Bonus Action when a potion did.",
  },
  roll_enclosing_barrier: {
    family: "battleActions",
    description:
      "Use when a combatant that a spell enclosed in a barrier takes an action to push against its walls and roll it, up to half the combatant's Speed.",
  },
  detach_monster: {
    family: "battleActions",
    description:
      "Use when a combatant takes an action to detach a monster that is attached to it, or, where the monster allows that, a monster within 5 feet that is attached to another creature. Some monsters need a Strength (Athletics) check.",
  },
  detach_self: {
    family: "battleActions",
    description:
      "Use when a monster that is attached to a creature spends 5 feet of its movement to detach itself. It can't move in any other way before it does.",
  },
  mount_or_dismount: {
    family: "battleActions",
    description:
      "Use when the active combatant gets on a mount within 5 feet that can carry it, or off the mount it rides. Either costs movement equal to half its Speed.",
  },
  direct_mount: {
    family: "battleActions",
    description:
      "Use when the active combatant directs the mount it rides, on its own turn: to move, to stand up from Prone, or to take its one action, which is Dash, Disengage or Dodge.",
  },
  stay_mounted: {
    family: "battleActions",
    description:
      "Use when the battle's only act is a rider's saving throw against falling off its mount, after the mount was moved against its will or either of them was knocked Prone. Request the DC 10 Dexterity saving throw's roll.",
  },
  take_stat_block_bonus_action: {
    family: "battleActions",
    description:
      "Use when the active combatant, or the mount it directs, takes a Bonus Action of its Stat Block that has an effect of its own, such as the Healing Touch, Fey Step or Fell Glare of Find Steed's steed.",
  },
  share_regained_hit_points: {
    family: "battleActions",
    description:
      "Use when the battle's only act is a summoned creature's share of the Hit Points that its summoner regained from a level 1+ spell, such as Life Bond. Report how far apart the two are.",
  },
  stanch_wound: {
    family: "battleActions",
    description:
      "Use when a combatant takes an action to stanch a wound that keeps losing Hit Points, its own or that of a creature within 5 feet.",
  },
  study_illusion: {
    family: "battleActions",
    description:
      "Use when a combatant takes the Study action to examine an illusion that a spell made: a phantasm in its own mind, or an image that others see too. The check that the hole names, against the caster's spell save DC, sees through it. That ends a phantasm's spell; an image stays for the other creatures.",
  },
  deal_phantasm_damage: {
    family: "battleActions",
    description:
      "Use when the active combatant has the phantasm of its spell deal its damage to the creature that perceives it, once on each of the caster's turns. It takes no action. The table says whether the phantasm is a dangerous creature or a hazard, and how far the target is from it.",
  },
  order_creatures: {
    family: "battleActions",
    description:
      "Use when the active combatant takes a Bonus Action to give orders to the creatures that its spell made (Animate Dead). The orders are for their next turn, or stand until others replace them. Without orders such a creature Dodges and moves only to avoid harm.",
  },
  stand_up: {
    family: "battleActions",
    description:
      "Use when the active combatant chooses to stand from Prone. Apply the movement cost and update its condition in the saved battle.",
  },
  start_battle: {
    family: "battleLifecycle",
  },
  start_turn: {
    family: "battleActions",
    description:
      "Use when the battle's only act is Start Turn. Resolve the active combatant's start-of-turn effects, such as a Death Saving Throw or a choice to gain Heroic Inspiration, and request their rolls or choices.",
  },
} as const;
