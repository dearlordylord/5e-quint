# Status of the translation

Written by `tools/port/port.py`. Do not edit. `status.json` has every record.

| Record kind | ported | partial | blocked | not battle-relevant | all |
|---|--:|--:|--:|--:|--:|
| statBlock | 188 | 135 | 7 | 0 | 330 |
| spell | 136 | 47 | 73 | 35 | 291 |
| class_feature | 48 | 31 | 19 | 69 | 167 |
| magic_item | 33 | 31 | 10 | 9 | 83 |
| weapon | 22 | 16 | 0 | 0 | 38 |
| species_trait | 13 | 6 | 0 | 13 | 32 |
| feat | 4 | 4 | 0 | 5 | 13 |
| armor | 0 | 12 | 0 | 0 | 12 |
| class | 0 | 0 | 0 | 12 | 12 |
| subclass | 0 | 0 | 0 | 12 | 12 |
| species | 9 | 0 | 0 | 0 | 9 |
| mastery | 7 | 0 | 0 | 1 | 8 |
| background | 0 | 0 | 0 | 4 | 4 |
| armor_template | 0 | 2 | 0 | 1 | 3 |
| weapon_template | 1 | 1 | 1 | 0 | 3 |
| shield_template | 0 | 2 | 0 | 0 | 2 |
| shield | 0 | 1 | 0 | 0 | 1 |
| **all** | **461** | **288** | **110** | **161** | **1020** |

47 of the ported and partial ones are "price only": all that a battle of the model sees is the action, the slot and the
Concentration, because the rest is a caller fact, or no part of a battle: antilife_shell, arcane_lock, arcanists_magic_aura, comprehend_languages, continual_flame, darkness, darkvision, detect_evil_and_good, detect_magic, detect_poison_and_disease, detect_thoughts, dimension_door, divination, find_traps, fog_cloud, gentle_repose, jump, knock, light, locate_animals_or_plants, locate_creature, locate_object, magic_item_folding_boat, magic_item_gem_of_seeing, magic_item_instant_fortress, magic_item_potion_of_clairvoyance, magic_item_potion_of_water_breathing, magic_item_sovereign_glue, major_image, message, misty_step, nondetection, pass_without_trace, prestidigitation, rope_trick, see_invisibility, sending, speak_with_animals, speak_with_plants, species_dwarf_stonecunning, stone_shape, thaumaturgy, tongues, true_seeing, wall_of_stone, water_breathing, water_walk.

## Missing words

119 words block 110 records. "Alone": records that need nothing else.

| Word | Needed by | Alone | Needs | Primitive |
|---|--:|--:|---|---|
| `content:no effects` | 21 | 19 | content | words of the SRD that the record leaves out |
| `content:left out` | 14 | 12 | content | words of the SRD that the record leaves out |
| `effect:grant_spell_access(spells without a translation)` | 7 | 7 | other records | the spells that an item casts |
| `feature:feature_augment` | 5 | 5 | vocabulary | one record's own rule |
| `effect:transform_target` | 4 | 2 | vocabulary | another shape chosen from the content |
| `spawned:inline` | 2 | 2 | vocabulary | one record's own rule |
| `effect:grant_extra_action` | 2 | 1 | vocabulary | one record's own rule |
| `later:an effect that lasts` | 2 | 1 | vocabulary | one record's own rule |
| `trait:Regeneration` | 2 | 1 | vocabulary | damage and healing at a turn boundary |
| `absent:node.castingTime` | 1 | 1 | content | words of the SRD that the record leaves out |
| `amount:threshold_tiers_exploding_max_die` | 1 | 1 | vocabulary | one record's own rule |
| `authoredConditionalMechanics:phantasm_damage` | 1 | 1 | vocabulary | one record's own rule |
| `duration:object` | 1 | 1 | vocabulary | one record's own rule |
| `effect:creature_type_ward` | 1 | 1 | vocabulary | one record's own rule |
| `effect:end_overlapping_spell_created_darkness` | 1 | 1 | vocabulary | one record's own rule |
| `effect:grant_spell_access(no record globe_of_invulnerability)` | 1 | 1 | content | words of the SRD that the record leaves out |
| `effect:grant_spell_access(no record private_sanctum)` | 1 | 1 | content | words of the SRD that the record leaves out |
| `effect:grant_spell_access(no record wish)` | 1 | 1 | content | words of the SRD that the record leaves out |
| `effect:modify_max_hp(for a while)` | 1 | 1 | vocabulary | Hit Point maximum for a while |
| `family:templated_multi_spawn` | 1 | 1 | vocabulary | a summoned creature with a sheet of its own |
| `feature:divine_sense` | 1 | 1 | vocabulary | one record's own rule |
| `feature:feature_choice` | 1 | 1 | vocabulary | one record's own rule |
| `feature:magic_action_heal_or_save_damage` | 1 | 1 | vocabulary | one record's own rule |
| `feature:ongoing_feature_activation_movement_rider` | 1 | 1 | vocabulary | Dash, Disengage and Dodge as operations |
| `feature:open_hand_technique` | 1 | 1 | vocabulary | the rest of the riders on a hit |
| `feature:spell_concentration_damage_protection` | 1 | 1 | vocabulary | one record's own rule |
| `feature:spell_save_protected_creatures` | 1 | 1 | vocabulary | save that some creatures fail or make by themselves |
| `field:attack_roll.continue` | 1 | 1 | vocabulary | a second set of targets |
| `field:mechanics.ongoingFeature` | 1 | 1 | vocabulary | one record's own rule |
| `onHit:a wound` | 1 | 1 | vocabulary | one record's own rule |
| `operation:on_attached_targeted` | 1 | 1 | vocabulary | a body that depends on the target |
| `record:weapon_template(ammunition)` | 1 | 1 | vocabulary | one record's own rule |
| `trait:Misty Escape` | 1 | 1 | vocabulary | something happens when a creature drops to 0 |
| `trait:Ooze Cube` | 1 | 1 | vocabulary | one record's own rule |
| `trait:Reflective Carapace` | 1 | 1 | vocabulary | images that take hits |
| `content:leaves the battle` | 2 | 0 | vocabulary | leaving the battle and coming back |
| `effect:block_magical_targeting_and_aoe` | 2 | 0 | decision | barriers and objects |
| `operation:on_affected_creature_spends_action` | 2 | 0 | vocabulary | one record's own rule |
| `operation:on_effect_starts` | 2 | 0 | vocabulary | lasting area |
| `predicate:has_condition` | 2 | 0 | vocabulary | a body that depends on the target |
| `absent:half_class_level_rounded_down_hours.unit` | 1 | 0 | content | words of the SRD that the record leaves out |
| `attachment:held_weapon` | 1 | 0 | decision | barriers and objects |
| `concentration:no effect` | 1 | 0 | vocabulary | an action for as long as a spell lasts |
| `condition:unarmed_or_monk_weapons_only` | 1 | 0 | vocabulary | one record's own rule |
| `duration:slot_tiered` | 1 | 0 | mapper | mapper only |
| `early:caster_lets_go_of_attached_weapon` | 1 | 0 | vocabulary | one record's own rule |
| `early:spell_has_dealt_total_damage` | 1 | 0 | vocabulary | one record's own rule |
| `early:target_completes_suggested_activity` | 1 | 0 | vocabulary | one record's own rule |
| `effect:allow_designated_creatures_safe_passage` | 1 | 0 | decision | barriers and objects |
| `effect:apply_condition_while_in_area_or_until_escape` | 1 | 0 | vocabulary | one record's own rule |
| `effect:area_anchor_or_layering_requirement` | 1 | 0 | vocabulary | lasting area |
| `effect:area_section_burns_away` | 1 | 0 | vocabulary | lasting area |
| `effect:block_magical_condition` | 1 | 0 | decision | barriers and objects |
| `effect:block_magical_speed_reduction` | 1 | 0 | decision | barriers and objects |
| `effect:block_max_hp_reduction` | 1 | 0 | vocabulary | Hit Point maximum for a while |
| `effect:block_teleport_and_planar_travel` | 1 | 0 | decision | barriers and objects |
| `effect:cap_attack_action_attacks` | 1 | 0 | vocabulary | one record's own rule |
| `effect:caster_directed_movement` | 1 | 0 | vocabulary | orders that a creature must follow |
| `effect:choose_action_or_bonus_action_each_turn` | 1 | 0 | vocabulary | one record's own rule |
| `effect:collapse_structure` | 1 | 0 | decision | barriers and objects |
| `effect:condition_persists_after_full_duration` | 1 | 0 | vocabulary | counted saves |
| `effect:curse_occurrence` | 1 | 0 | vocabulary | one record's own rule |
| `effect:damage_structure` | 1 | 0 | decision | barriers and objects |
| `effect:effect_end_target_state` | 1 | 0 | vocabulary | one record's own rule |
| `effect:enclose_target` | 1 | 0 | vocabulary | one record's own rule |
| `effect:end_if_created_in_occupied_space` | 1 | 0 | decision | barriers and objects |
| `effect:escape_nonmagical_restraints` | 1 | 0 | vocabulary | one record's own rule |
| `effect:fall_when_effect_ends` | 1 | 0 | vocabulary | one record's own rule |
| `effect:feather_fall_mitigation` | 1 | 0 | vocabulary | one record's own rule |
| `effect:force_fall` | 1 | 0 | vocabulary | one record's own rule |
| `effect:grab_fixed_object` | 1 | 0 | vocabulary | one record's own rule |
| `effect:grant_bonus_action_attack` | 1 | 0 | vocabulary | one record's own rule |
| `effect:modify_damage_numeric` | 1 | 0 | vocabulary | one record's own rule |
| `effect:modify_roll_advantage(abilityFilter)` | 1 | 0 | vocabulary | one record's own rule |
| `effect:modify_roll_advantage(count)` | 1 | 0 | vocabulary | one record's own rule |
| `effect:modify_roll_numeric(abilityFilter)` | 1 | 0 | vocabulary | one record's own rule |
| `effect:object_contact_damage` | 1 | 0 | decision | barriers and objects |
| `effect:ordered_barrier_layers` | 1 | 0 | decision | barriers and objects |
| `effect:override_attached_weapon_attack` | 1 | 0 | vocabulary | one record's own rule |
| `effect:prevent_spellcasting_and_magic_actions` | 1 | 0 | vocabulary | one record's own rule |
| `effect:repeat_save_counter` | 1 | 0 | vocabulary | counted saves |
| `effect:replace_damage_die` | 1 | 0 | vocabulary | one record's own rule |
| `effect:revive_dead_creature` | 1 | 0 | vocabulary | reviving and stabilizing |
| `effect:somatic_spell_failure_chance` | 1 | 0 | vocabulary | one record's own rule |
| `effect:substitute_ability_for_rolls` | 1 | 0 | vocabulary | one record's own rule |
| `effect:suppress_magic_items` | 1 | 0 | vocabulary | ending the spells of others |
| `effect:suppress_ongoing_magic_effects` | 1 | 0 | vocabulary | ending the spells of others |
| `effect:suspend_in_area` | 1 | 0 | vocabulary | one record's own rule |
| `field:composite.effects` | 1 | 0 | vocabulary | one record's own rule |
| `field:mechanics.hitLimit` | 1 | 0 | vocabulary | one record's own rule |
| `field:multiattack.perLivingHead` | 1 | 0 | vocabulary | something happens when a creature drops to 0 |
| `field:on_creature_enters_distance_of_spatial_manifestation.creatureDispositionFilter` | 1 | 0 | vocabulary | one record's own rule |
| `field:selection.comprehension` | 1 | 0 | mapper | mapper only |
| `field:selection.maxCreatureSize` | 1 | 0 | mapper | mapper only |
| `hit:damage type` | 1 | 0 | vocabulary | the rest of the riders on a hit |
| `later:choose_effect_mode` | 1 | 0 | vocabulary | one record's own rule |
| `later:object_contact_damage` | 1 | 0 | vocabulary | one record's own rule |
| `later:transform_target` | 1 | 0 | vocabulary | one record's own rule |
| `operation:on_attached_turn_start(area)` | 1 | 0 | vocabulary | one record's own rule |
| `operation:on_caster_turn_end(other)` | 1 | 0 | vocabulary | one record's own rule |
| `operation:on_creature_attempts_magical_escape` | 1 | 0 | vocabulary | lasting area |
| `operation:on_creature_moves_through_area` | 1 | 0 | vocabulary | lasting area |
| `operation:on_creature_moves_within_area` | 1 | 0 | vocabulary | lasting area |
| `operation:on_creature_starts_turn_within_area` | 1 | 0 | vocabulary | lasting area |
| `operation:on_creature_starts_turn_within_distance_of_spatial_manifestation` | 1 | 0 | vocabulary | lasting area |
| `operation:on_object_section_destroyed` | 1 | 0 | decision | barriers and objects |
| `operation:on_structure_collapses` | 1 | 0 | decision | barriers and objects |
| `phase:second target set` | 1 | 0 | vocabulary | a second set of targets |
| `predicate:at_hp_threshold` | 1 | 0 | vocabulary | a body that depends on the target |
| `predicate:table_witnessed_attachment_within_spell_range` | 1 | 0 | vocabulary | a body that depends on the target |
| `repeat:after_caster_directed_movement` | 1 | 0 | vocabulary | repeated save with a difference |
| `target:dead` | 1 | 0 | vocabulary | reviving and stabilizing |
| `target:falling` | 1 | 0 | vocabulary | one record's own rule |
| `trait:Loathsome Limbs (4/Day)` | 1 | 0 | vocabulary | something happens when a creature drops to 0 |
| `trait:Multiple Heads` | 1 | 0 | vocabulary | something happens when a creature drops to 0 |
| `trait:Reactive Heads` | 1 | 0 | vocabulary | something happens when a creature drops to 0 |
| `trigger:self_or_visible_creature_falls` | 1 | 0 | vocabulary | one record's own rule |
| `value:target_effect_escape_action.actor="target_or_creature_within_reach"` | 1 | 0 | mapper | mapper only |
| `zone:lasting effect on whoever is in the area` | 1 | 0 | vocabulary | lasting area |

## Mapped and ignored words

352 words have a mapper.

| Word | Records | |
|---|--:|---|
| `literal:literal` | 330 | mapped |
| `record:statBlock` | 330 | mapped |
| `speed:walk` | 330 | mapped |
| `procedure:attack_roll` | 321 | mapped |
| `record:spell` | 291 | mapped |
| `casting:action` | 229 | mapped |
| `family:activation` | 202 | mapped |
| `attachment:hole` | 199 | mapped |
| `record:class_feature` | 167 | mapped |
| `phase:direct` | 134 | mapped |
| `attachment:target` | 127 | mapped |
| `feature:passive` | 123 | mapped |
| `duration:concentration` | 117 | mapped |
| `procedure:multiattack` | 108 | mapped |
| `speed:fly` | 106 | mapped |
| `phase:save_gate` | 100 | mapped |
| `dc:caster_spell_save_dc` | 97 | mapped |
| `duration:timed` | 88 | mapped |
| `limit:recharge` | 86 | mapped |
| `record:magic_item` | 83 | mapped |
| `family:ongoing_effect` | 79 | mapped |
| `attachment:area` | 78 | mapped |
| `effect:damage` | 73 | mapped |
| `duration:instantaneous` | 71 | mapped |
| `dc:fixed` | 66 | mapped |
| `speed:swim` | 63 | mapped |
| `attachment:self` | 60 | mapped |
| `limit:daily` | 60 | mapped |
| `operation:passive` | 54 | mapped |
| `procedure:multiattack_with_options` | 54 | mapped |
| `casting:bonus_action` | 53 | mapped |
| `procedure:save_with_effects` | 53 | mapped |
| `procedure:spellcasting` | 53 | mapped |
| `speed:climb` | 51 | mapped |
| `amount:linear_per_level` | 49 | mapped |
| `feature:activation` | 48 | mapped |
| `procedure:save` | 48 | mapped |
| `effect:composite` | 43 | mapped |
| `effect:apply_condition` | 42 | mapped |
| `record:weapon` | 38 | mapped |
| `amount:fixed` | 37 | mapped |
| `trait:saving_throw_advantage_against_spell_or_other_magical_effect` | 34 | mapped |
| `effect:modify_roll_advantage` | 32 | mapped |
| `record:species_trait` | 32 | mapped |
| `trait:choose_success_on_failed_saving_throw` | 32 | mapped |
| `casting:standard_action` | 29 | mapped |
| `effect:grant_spell_access` | 28 | mapped |
| `casting:minutes` | 27 | mapped |
| `onHit:grapple_target` | 27 | mapped |
| `procedure:make_attack` | 27 | mapped |
| `effect:grant_feat` | 26 | ignored: what it grants is a record of its own |
| `procedure:cast` | 24 | mapped |
| `uses:use_count` | 24 | mapped |
| `condition:holding_item` | 22 | mapped |
| `effect:modify_roll_numeric` | 22 | mapped |
| `speed:burrow` | 21 | mapped |
| `uses:charge_pool` | 21 | mapped |
| `onHit:apply_condition_if_target_size_at_most` | 20 | mapped |
| `condition:wearing_item` | 19 | mapped |
| `phase:attack_roll` | 19 | mapped |
| `effect:grant_resistance` | 18 | mapped |
| `effect:none` | 18 | mapped |
| `procedure:movement` | 18 | mapped |
| `trait:attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target` | 18 | mapped |
| `onHit:apply_condition` | 16 | mapped |
| `onHit:straight_movement_rider` | 16 | mapped |
| `operation:on_caster_spends_action` | 16 | mapped |
| `effect:modify_ac` | 14 | mapped |
| `feature:consumable_effects` | 14 | mapped |
| `operation:on_creature_enters_area` | 14 | mapped |
| `effect:grant_sense` | 13 | ignored: light and sight are caller facts |
| `property:two_handed` | 13 | mapped |
| `record:feat` | 13 | mapped |
| `feature:on_hit_trigger` | 12 | mapped |
| `record:armor` | 12 | mapped |
| `record:class` | 12 | mapped |
| `record:subclass` | 12 | mapped |
| `amount:threshold_tiers` | 11 | mapped |
| `effect:grant_speed` | 11 | mapped |
| `feature:composite` | 11 | mapped |
| `operation:on_creature_ends_turn_in_area` | 11 | mapped |
| `attachment:object` | 10 | mapped |
| `procedure:action_option` | 10 | mapped |
| `procedure:reaction` | 10 | mapped |
| `attachment:location` | 9 | mapped |
| `effect:area_is_difficult_terrain` | 9 | ignored: the caller counts the steps of a path |
| `effect:emit_bright_and_dim_illumination` | 9 | ignored: light and sight are caller facts |
| `effect:modify_damage_numeric` | 9 | mapped |
| `property:ammunition` | 9 | mapped |
| `property:heavy` | 9 | mapped |
| `record:species` | 9 | mapped |
| `repeat:end_of_target_turn` | 9 | mapped |
| `casting:hours` | 8 | mapped |
| `effect:heal_hp` | 8 | mapped |
| `effect:remove_condition` | 8 | mapped |
| `effect:set_ability_score` | 8 | mapped |
| `property:light` | 8 | mapped |
| `record:mastery` | 8 | mapped |
| `early:target_damaged_by_caster_or_ally` | 7 | mapped |
| `effect:grant_proficiency` | 7 | ignored: it is on the sheet before the battle |
| `effect:grant_spell_free_casts` | 7 | mapped |
| `effect:scale_attack_count` | 7 | mapped |
| `feature:class_feature_acquisition_choice` | 7 | mapped |
| `onHit:target_saving_throw` | 7 | mapped |
| `property:thrown` | 7 | mapped |
| `property:versatile` | 7 | mapped |
| `trait:flying_does_not_provoke_opportunity_attacks` | 7 | mapped |
| `effect:modify_speed` | 6 | mapped |
| `feature:feature_augment` | 6 | mapped |
| `onHit:forced_movement` | 6 | mapped |
| `operation:on_area_moves_into_creature_space` | 6 | mapped |
| `property:finesse` | 6 | mapped |
| `property:loading` | 6 | mapped |
| `casting:study` | 5 | mapped |
| `condition:all_of` | 5 | mapped |
| `condition:unarmored` | 5 | mapped |
| `early:caster_recasts_spell` | 5 | mapped |
| `effect:area_is_heavily_obscured` | 5 | ignored: light and sight are caller facts |
| `effect:create_object` | 5 | mapped |
| `effect:detect` | 5 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:force_move` | 5 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:grant_condition_immunity` | 5 | mapped |
| `effect:grant_expertise` | 5 | ignored: it is on the sheet before the battle |
| `effect:grant_temp_hp` | 5 | mapped |
| `effect:modify_ac_set_base` | 5 | mapped |
| `effect:transform_target` | 5 | mapped |
| `family:spawned_creature` | 5 | mapped |
| `feature:spellcasting_charge_pool` | 5 | mapped |
| `feature:weapon_mastery_choice` | 5 | ignored: what it grants is a record of its own |
| `property:reach` | 5 | mapped |
| `trait:attack_roll_and_ability_check_disadvantage_in_sunlight` | 5 | mapped |
| `casting:reaction` | 4 | mapped |
| `condition:not_wearing_armor` | 4 | mapped |
| `condition:not_wielding_shield` | 4 | mapped |
| `duration:permanent` | 4 | mapped |
| `early:area_dispersed_by_strong_wind` | 4 | mapped |
| `early:target_casts_spell` | 4 | mapped |
| `early:target_deals_damage` | 4 | mapped |
| `early:target_makes_attack_roll` | 4 | mapped |
| `effect:create_illusion` | 4 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:effect_of_spell` | 4 | mapped |
| `effect:grant_class_level_prepared_spell_access` | 4 | ignored: what it grants is a record of its own |
| `effect:grant_spell_access_choice` | 4 | ignored: what it grants is a record of its own |
| `effect:ignite_objects` | 4 | ignored: objects are not part of the model |
| `effect:modify_max_hp` | 4 | mapped |
| `family:triggered_reaction` | 4 | mapped |
| `feature:consumable_healing` | 4 | mapped |
| `feature:reaction_roll_or_damage_reduction` | 4 | mapped |
| `feature:resource_recovery` | 4 | mapped |
| `hit:add_attack_damage_dice` | 4 | mapped |
| `onHit:start_burning` | 4 | mapped |
| `operation:attack_outcome` | 4 | mapped |
| `operation:on_attached_turn_start` | 4 | mapped |
| `operation:on_creature_starts_turn_in_area` | 4 | mapped |
| `record:background` | 4 | mapped |
| `repeat:on_target_takes_damage` | 4 | mapped |
| `early:target_takes_damage` | 3 | mapped |
| `effect:block_line_of_sight` | 3 | mapped |
| `effect:modify_size_category` | 3 | mapped |
| `effect:restrict_action_usage` | 3 | mapped |
| `effect:set_speed` | 3 | mapped |
| `effect:set_speed_ratio` | 3 | mapped |
| `effect:suppress_condition_benefit` | 3 | mapped |
| `effect:target_effect_escape_action` | 3 | mapped |
| `feature:magic_initiate` | 3 | mapped |
| `feature:resource_container` | 3 | mapped |
| `feature:spawned_creature` | 3 | mapped |
| `feature:species_lineage_choice` | 3 | mapped |
| `onHit:attach_to_target` | 3 | mapped |
| `onHit:conditional_bonus_damage` | 3 | mapped |
| `onHit:decrease_hit_point_maximum_by_damage_taken` | 3 | mapped |
| `operation:on_caster_turn_start` | 3 | mapped |
| `record:armor_template` | 3 | mapped |
| `record:weapon_template` | 3 | mapped |
| `attachment:mark` | 2 | mapped |
| `attachment:spell_spatial_manifestation` | 2 | mapped |
| `casting:replace_attack` | 2 | mapped |
| `effect:area_is_lightly_obscured` | 2 | ignored: light and sight are caller facts |
| `effect:area_movement_cost_multiplier` | 2 | ignored: the caller counts the steps of a path |
| `effect:audible` | 2 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:block_ethereal_travel` | 2 | mapped |
| `effect:block_travel` | 2 | mapped |
| `effect:break_concentration` | 2 | mapped |
| `effect:cannot_be_dispelled_by_spell` | 2 | mapped |
| `effect:conditional_by_current_hp` | 2 | mapped |
| `effect:create_sensor` | 2 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:emit_dim_illumination` | 2 | mapped |
| `effect:grant_creature_communication` | 2 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:grant_damage_immunity` | 2 | mapped |
| `effect:grant_language` | 2 | ignored: it is on the sheet before the battle |
| `effect:grant_language_choice` | 2 | ignored: it is on the sheet before the battle |
| `effect:grant_language_understanding` | 2 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:modify_ability_score` | 2 | mapped |
| `effect:modify_save_dc` | 2 | mapped |
| `effect:negate_named_effect` | 2 | mapped |
| `effect:reduce_damage_taken` | 2 | mapped |
| `effect:remote_perception` | 2 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:teleport` | 2 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:transport_exile` | 2 | mapped |
| `effect:water_breathing` | 2 | ignored: breathing is not part of the model |
| `feature:class_cantrip_damage_ability_modifier` | 2 | mapped |
| `feature:consumable_restoration` | 2 | mapped |
| `feature:magic_action_save_gated_condition` | 2 | mapped |
| `feature:save_damage_replacement` | 2 | mapped |
| `feature:spell_damage_roll_ability_modifier` | 2 | mapped |
| `feature:triggered_replacement` | 2 | mapped |
| `hit:modify_roll_advantage` | 2 | mapped |
| `onHit:curse` | 2 | mapped |
| `onHit:decrease_speed` | 2 | mapped |
| `onHit:next_attack_roll_advantage` | 2 | mapped |
| `onHit:next_attack_roll_disadvantage` | 2 | mapped |
| `operation:on_attached_hit_by_attack_roll` | 2 | mapped |
| `operation:on_caster_turn_end` | 2 | mapped |
| `operation:on_creature_ends_turn_within_distance_of_area` | 2 | mapped |
| `operation:on_creature_enters_distance_of_spatial_manifestation` | 2 | mapped |
| `operation:on_creature_studies` | 2 | mapped |
| `procedure:boon` | 2 | mapped |
| `procedure:use_action` | 2 | mapped |
| `record:shield_template` | 2 | mapped |
| `trait:movement_does_not_provoke_opportunity_attacks` | 2 | mapped |
| `amount:proficiency_bonus` | 1 | mapped |
| `amount:resource_spent_linear` | 1 | mapped |
| `attachment:caster_target_bond` | 1 | mapped |
| `condition:item_on_person` | 1 | mapped |
| `condition:wearing_armor` | 1 | mapped |
| `dc:innate_dc` | 1 | mapped |
| `duration:rolled_time` | 1 | mapped |
| `early:attached_bond_exceeds_range` | 1 | mapped |
| `early:caster_drops_to_0_hp` | 1 | mapped |
| `early:spell_cast_again_on_connected_creature` | 1 | mapped |
| `early:target_dons_armor` | 1 | mapped |
| `effect:allow_reaction_stand_up` | 1 | mapped |
| `effect:alter_item_kind` | 1 | ignored: objects are not part of the model |
| `effect:area_emits_dim_light` | 1 | ignored: light and sight are caller facts |
| `effect:area_has_strong_wind` | 1 | ignored: gas and flames in a wind are for the caller, who ends such an effect |
| `effect:area_is_magical_darkness` | 1 | ignored: light and sight are caller facts |
| `effect:assign_courier_task` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:block_divination_targeting_and_scrying_perception` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:block_flying_movement` | 1 | mapped |
| `effect:block_gases_and_gaseous_creatures` | 1 | mapped |
| `effect:block_projectiles` | 1 | mapped |
| `effect:block_reanimation` | 1 | ignored: objects are not part of the model |
| `effect:bond_objects` | 1 | ignored: objects are not part of the model |
| `effect:choose_effect_mode` | 1 | mapped |
| `effect:compelled_dash_away_each_turn` | 1 | mapped |
| `effect:compelled_target_next_turn` | 1 | mapped |
| `effect:conditional_bonus_damage` | 1 | mapped |
| `effect:container_storage` | 1 | ignored: objects are not part of the model |
| `effect:create_extradimensional_space` | 1 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:creature_location_sense` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:creature_type_protection` | 1 | mapped |
| `effect:deliver_mental_message` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:deliver_whispered_message` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:deny_opportunity_attack` | 1 | mapped |
| `effect:divination_question_answer` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:douse_exposed_flames` | 1 | ignored: objects are not part of the model |
| `effect:emit_bright_illumination` | 1 | mapped |
| `effect:emit_dim_illumination_until_end_of_caster_next_turn` | 1 | mapped |
| `effect:end_current_effect` | 1 | mapped |
| `effect:end_ongoing_spells` | 1 | mapped |
| `effect:end_overlapping_spell_created_bright_or_dim_light` | 1 | ignored: light and sight are caller facts |
| `effect:force_drop_item` | 1 | mapped |
| `effect:forced_reaction_movement` | 1 | mapped |
| `effect:grant_alternate_action_cost` | 1 | mapped |
| `effect:grant_cover` | 1 | ignored: cover is a caller fact |
| `effect:grant_die_token` | 1 | mapped |
| `effect:grant_hidden_language_messages` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:grant_land_choice_prepared_spell_access` | 1 | ignored: what it grants is a record of its own |
| `effect:grant_liquid_surface_traversal` | 1 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:grant_unarmed_strike_damage_type_choice` | 1 | mapped |
| `effect:grant_weapon_attack_enhancement` | 1 | mapped |
| `effect:heal_to_max_hp` | 1 | mapped |
| `effect:ignore_difficult_terrain` | 1 | ignored: the caller counts the steps of a path |
| `effect:ignore_web_restrictions` | 1 | ignored: the caller counts the steps of a path |
| `effect:initiative_swap` | 1 | ignored: the caller gives the order of turns |
| `effect:jack_of_all_trades_ability_check_bonus` | 1 | ignored: on the sheet: the bonus of each skill is given with the creature |
| `effect:jump_movement_replacement` | 1 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:levitate_target` | 1 | ignored: places are not part of the model: the caller moves the creatures |
| `effect:locate_kind` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:lock_object` | 1 | ignored: objects are not part of the model |
| `effect:magical_identity_mask` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:make_stable` | 1 | mapped |
| `effect:maximize_healing_received` | 1 | mapped |
| `effect:modify_ac_set_floor` | 1 | mapped |
| `effect:modify_crit_range` | 1 | mapped |
| `effect:modify_sense_range` | 1 | ignored: light and sight are caller facts |
| `effect:negate_instant_death` | 1 | mapped |
| `effect:negate_triggering_spell` | 1 | mapped |
| `effect:object_destroyed_by_spell` | 1 | ignored: objects are not part of the model |
| `effect:object_immune_to_all_damage` | 1 | ignored: objects are not part of the model |
| `effect:object_location_sense` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:offer_ability_substitution_for_ability_checks` | 1 | ignored: on the sheet: the bonus of each skill is given with the creature |
| `effect:offer_ability_substitution_for_jump_distance` | 1 | ignored: the caller counts the steps of a path |
| `effect:prevent_creature_passage` | 1 | mapped |
| `effect:prevent_drop_to_0_hp` | 1 | mapped |
| `effect:prevent_hit_point_regain` | 1 | mapped |
| `effect:push_unsecured_objects` | 1 | ignored: objects are not part of the model |
| `effect:release_object_access` | 1 | ignored: objects are not part of the model |
| `effect:remove_equipment_requirement` | 1 | ignored: the Speed and the Armor Class on the sheet count it in |
| `effect:reveal_save_outcome_to_caster` | 1 | ignored: the caller sees every roll, and says to the players what they may know |
| `effect:revert_shape_shift_to_true_form` | 1 | mapped |
| `effect:roll_turn_behavior` | 1 | mapped |
| `effect:see_invisible_and_ethereal` | 1 | ignored: light and sight are caller facts |
| `effect:set_size_category` | 1 | mapped |
| `effect:shape_stone` | 1 | ignored: objects are not part of the model |
| `effect:spell_created_held_object` | 1 | mapped |
| `effect:suppress_arcane_lock` | 1 | ignored: objects are not part of the model |
| `effect:suppress_condition_self_end` | 1 | mapped |
| `effect:suppress_incoming_critical_hit` | 1 | mapped |
| `effect:suppress_movement_trace` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `effect:suppress_roll_disadvantage` | 1 | ignored: no rule of the model tests Stealth |
| `effect:suppress_shape_shifting_while_in_area` | 1 | mapped |
| `effect:take_standard_action` | 1 | mapped |
| `effect:transfer_weapon_bonus_to_ac` | 1 | mapped |
| `effect:truthfulness_constraint` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `family:minor_magic_effect_menu` | 1 | mapped |
| `family:modal_ongoing_effect` | 1 | mapped |
| `family:passive_hit_intercept` | 1 | mapped |
| `family:stone_merge` | 1 | mapped |
| `feature:acrobatic_movement` | 1 | ignored: the caller counts the steps of a path |
| `feature:alternate_action_cost` | 1 | mapped |
| `feature:attack_roll_defense_choice` | 1 | mapped |
| `feature:bonus_action_delegated_standard_actions` | 1 | mapped |
| `feature:bonus_action_healing_movement_rider` | 1 | mapped |
| `feature:brutal_strike` | 1 | mapped |
| `feature:chosen_prepared_spell_access` | 1 | ignored: it is on the sheet before the battle |
| `feature:circle_spell_recovery` | 1 | mapped |
| `feature:class_spellcasting_projection` | 1 | ignored: it is on the sheet before the battle |
| `feature:combat_turn_start_heroic_inspiration` | 1 | mapped |
| `feature:consumable_poison` | 1 | mapped |
| `feature:creature_space_movement_permission` | 1 | ignored: the caller counts the steps of a path |
| `feature:cunning_strike` | 1 | mapped |
| `feature:cunning_strike_option_grant` | 1 | mapped |
| `feature:d20_test_die_minimum` | 1 | mapped |
| `feature:d20_test_feature_die` | 1 | mapped |
| `feature:d20_test_natural_one_reroll` | 1 | mapped |
| `feature:damage_die_floor` | 1 | ignored: the caller gives the sum of the dice, and may count a 1 or a 2 as a 3: the bounds are the same |
| `feature:druid_wild_companion_spell_cast` | 1 | mapped |
| `feature:emanation_aura` | 1 | mapped |
| `feature:enemy_zero_hit_point_temporary_hit_points` | 1 | mapped |
| `feature:failed_ability_check_resource_boost` | 1 | mapped |
| `feature:failed_saving_throw_reaction_reroll` | 1 | mapped |
| `feature:failed_saving_throw_reroll` | 1 | mapped |
| `feature:grappler` | 1 | mapped |
| `feature:hide_action_obscurement_permission` | 1 | ignored: hiding is not part of the model |
| `feature:hunters_prey` | 1 | mapped |
| `feature:initiative_focus_recovery` | 1 | mapped |
| `feature:light_extra_attack_damage_ability_modifier` | 1 | mapped |
| `feature:light_property_extra_attack_timing` | 1 | mapped |
| `feature:magic_action_area_save_damage_healing` | 1 | mapped |
| `feature:magic_action_healing_pool` | 1 | mapped |
| `feature:marked_creature_defenses_disclosure` | 1 | ignored: knowledge, senses and speech are not part of a battle of the model |
| `feature:marked_damage_secondary_target` | 1 | mapped |
| `feature:martial_arts_self_healing` | 1 | mapped |
| `feature:metamagic_options` | 1 | mapped |
| `feature:potent_cantrip` | 1 | mapped |
| `feature:prepared_spell_list_expansion` | 1 | ignored: it is on the sheet before the battle |
| `feature:prepared_spell_rest_replacement` | 1 | ignored: it needs a rest or more time than a battle has |
| `feature:remarkable_athlete` | 1 | mapped |
| `feature:resource_exchanges` | 1 | mapped |
| `feature:resource_pool` | 1 | mapped |
| `feature:rest_triggered_exhaustion_reduction` | 1 | ignored: rests and dawns are outside of a battle |
| `feature:rest_triggered_heroic_inspiration` | 1 | mapped |
| `feature:sacred_weapon` | 1 | mapped |
| `feature:saving_throw_proficiency_grant` | 1 | mapped |
| `feature:self_restoration` | 1 | mapped |
| `feature:shared_charge_pool` | 1 | mapped |
| `feature:sleepless_trance` | 1 | ignored: it needs a rest or more time than a battle has |
| `feature:species_ancestry_benefit_choice` | 1 | mapped |
| `feature:species_lineage_ability_spell_access` | 1 | ignored: what it grants is a record of its own |
| `feature:spell_slot_healing_caster_recovery` | 1 | mapped |
| `feature:spell_slot_healing_modifier` | 1 | mapped |
| `feature:spellbook_ritual_access` | 1 | ignored: it needs a rest or more time than a battle has |
| `feature:steady_aim` | 1 | mapped |
| `feature:stunning_strike` | 1 | mapped |
| `feature:weapon_attack_miss_damage` | 1 | mapped |
| `feature:weapon_mastery_property_replacement` | 1 | mapped |
| `feature:wizard_spellbook_learning` | 1 | ignored: it needs a rest or more time than a battle has |
| `hit:follow_up_attack` | 1 | mapped |
| `hit:push_creature` | 1 | ignored: places are not part of the model: the caller moves the creatures |
| `hit:reroll_weapon_damage_dice` | 1 | mapped |
| `hit:save_gate` | 1 | mapped |
| `hit:speed_delta` | 1 | mapped |
| `limit:recharge_after_rest` | 1 | mapped |
| `onHit:apply_condition_until_long_rest_save` | 1 | mapped |
| `onHit:damage_of_chosen_resistance_type` | 1 | mapped |
| `onHit:prevent_reactions` | 1 | mapped |
| `operation:on_attached_damaged` | 1 | mapped |
| `operation:on_attached_spends_action` | 1 | mapped |
| `operation:on_attached_turn_end` | 1 | mapped |
| `operation:on_caster_moves_on_turn` | 1 | mapped |
| `operation:on_creature_ends_turn_within_distance_of_spatial_manifestation` | 1 | mapped |
| `operation:on_creature_moves` | 1 | mapped |
| `operation:on_spatial_manifestation_moves_within_distance_of_creature` | 1 | mapped |
| `phase:ability_check_gate` | 1 | mapped |
| `procedure:area_damage` | 1 | mapped |
| `procedure:standard_actions` | 1 | mapped |
| `record:shield` | 1 | mapped |
| `speed:gm_choice` | 1 | mapped |
| `trait:attack_roll_advantage_against_creature_missing_hit_points` | 1 | mapped |
| `trait:attack_roll_advantage_while_bloodied` | 1 | mapped |
| `trait:attack_roll_against_self_disadvantage_unless_incapacitated` | 1 | mapped |
| `trait:attack_roll_and_saving_throw_advantage_while_bloodied` | 1 | mapped |
| `trait:attack_roll_disadvantage_in_bright_light` | 1 | mapped |
| `trait:d20_test_disadvantage_in_sunlight` | 1 | mapped |
| `trait:dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated` | 1 | mapped |
| `trait:emanation_attack_roll_and_saving_throw_advantage` | 1 | mapped |
| `trait:has_invisible_condition` | 1 | mapped |
| `trait:melee_attack_roll_advantage_while_bloodied` | 1 | mapped |
| `trait:multiple_heads` | 1 | mapped |
| `trait:one_reaction_on_every_turn` | 1 | mapped |
| `trait:opportunity_attack_reaction_per_head_beyond_first` | 1 | mapped |
| `trait:saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss` | 1 | mapped |
| `trigger:any_of` | 1 | mapped |
| `trigger:creature_casts_spell` | 1 | mapped |
| `trigger:hit_by_attack_roll` | 1 | mapped |
| `trigger:takes_damage_from_creature` | 1 | mapped |
| `trigger:targeted_by_named_spell` | 1 | mapped |

## Facets that are left out

Of records that are `partial`.

| Facet | Records |
|---|--:|
| actions: an entry that is text only | 67 |
| casting a spell that has no translation | 44 |
| changing what it wears or holds during a battle | 41 |
| what is left out of a spell that it casts | 30 |
| 1 more legendary action in the lair | 26 |
| 1 more use of Legendary Resistance in the lair | 26 |
| bonusActions: an entry that is text only | 23 |
| casting a spell that has changes of its own | 22 |
| objects as targets | 13 |
| wearing it without training | 12 |
| reactions: an entry that is text only | 11 |
| casting it where nobody stands | 10 |
| Dash with another Speed than walking | 9 |
| Hide, which is not in the model | 9 |
| a wielder with a score below 13, who has Disadvantage | 9 |
| changing between one and two hands during a battle | 7 |
| casting it with a higher slot | 6 |
| Multiattack: a use of mind_spike, which has no translation | 4 |
| ability checks: nobody is asked about them | 4 |
| walking 40 feet in another form | 4 |
| Multiattack: a use of Slowing Breath, which has no translation | 3 |
| Multiattack: a use of Weakening Breath, which has no translation | 3 |
| a slot of a higher level, which makes it last longer | 3 |
| a willing target, who makes no save | 3 |
| the caster in its own area | 3 |
| trait Coven Magic: spells it may cast | 3 |
| Heroic Inspiration for a die of damage or healing, an ability check, or a roll that has not failed | 2 |
| Multiattack: a use of shatter, which has no translation | 2 |
| attacking and breaking what it makes, which is an object with Hit Points | 2 |
| ending it at will | 2 |
| fewer charges than the most that it can have when it is found | 2 |
| leaving the bonus out | 2 |
| legendaryActions: Banish (text only) | 2 |
| legendaryActions: Cloud of Insects (text only) | 2 |
| legendaryActions: Giggling Magic (text only) | 2 |
| legendaryActions: Mind Invasion (text only) | 2 |
| legendaryActions: Mind Jolt (text only) | 2 |
| legendaryActions: Noxious Miasma (text only) | 2 |
| legendaryActions: Sonic Boom (text only) | 2 |
| legendaryActions: Weight of Years (text only) | 2 |
| moving the mark to another creature | 2 |
| trait Wishes: spells it may cast | 2 |
| 1d10 more damage outdoors in a storm, which the record does not have | 1 |
| Burst of Ingenuity: for an ability check, and for a save before it is known to have failed | 1 |
| Careful Spell | 1 |
| Concentration on the plants while nobody is caught in them | 1 |
| Cunning Strike, Withdraw: moving half the Speed at once | 1 |
| Deflect Missile: redirecting the attack | 1 |
| Distant Spell | 1 |
| Extended Spell | 1 |
| Flurry of Blows | 1 |
| Heightened Spell | 1 |
| Multiattack: Rotting Fist, which has no translation | 1 |
| Multiattack: a use of Bite (Bear or Hybrid Form Only), which has no translation | 1 |
| Multiattack: a use of Bite (Rat or Hybrid Form Only), which has no translation | 1 |
| Multiattack: a use of Bite (Tiger or Hybrid Form Only), which has no translation | 1 |
| Multiattack: a use of Bite (Wolf or Hybrid Form Only), which has no translation | 1 |
| Multiattack: a use of Engulf, which has no translation | 1 |
| Multiattack: a use of Entangling Rope (Requires Magic Rope), which has no translation | 1 |
| Multiattack: a use of Fling, which has no translation | 1 |
| Multiattack: a use of Gore (Boar or Hybrid Form Only), which has no translation | 1 |
| Multiattack: a use of Infernal Tail, which has no translation | 1 |
| Multiattack: a use of Pummel, which has no translation | 1 |
| Multiattack: a use of Shield Bash, which has no translation | 1 |
| Multiattack: a use of Slaying Bow, which has no translation | 1 |
| Multiattack: a use of Swallow, which has no translation | 1 |
| Multiattack: a use of Vortex, which has no translation | 1 |
| Multiattack: a use of charm_monster, which has no translation | 1 |
| Necrotic Strike: Rotting Fist, which has no translation | 1 |
| Opportunity Attacks against the creature that has to flee | 1 |
| Quickened Spell | 1 |
| Smother: choosing the grapple only after the hit, or with an Opportunity Attack | 1 |
| Subtle Spell | 1 |
| Temporary Hit Points for somebody after the damage of a cantrip | 1 |
| Transmuted Spell | 1 |
| Twinned Spell | 1 |
| a choice for each of several targets | 1 |
| a climb Speed in another form | 1 |
| a die off a damage roll | 1 |
| a higher Dexterity in armor | 1 |
| a new choice of the damage type with each attack: it is made when the spell is cast | 1 |
| a save that succeeds with a 1 on the d20 | 1 |
| a spell attack that does Bludgeoning, Piercing or Slashing damage, before level 13 | 1 |
| a vampire that is its master in the same battle, who could charm it | 1 |
| a weapon that nobody holds, and passing it on | 1 |
| acting while there is nowhere to flee to | 1 |
| an early end that the caster has chosen, which the record does not have | 1 |
| another Speed that the GM chooses | 1 |
| another form of the familiar, or a second one after the first is gone | 1 |
| another place in the order of turns | 1 |
| attacking recklessly with a first attack that is not one of the Attack action | 1 |
| becoming visible again, and taking the ring off | 1 |
| casting feather_fall as a Reaction | 1 |
| casting hellish_rebuke as a Reaction | 1 |
| casting shield as a Reaction | 1 |
| dispelling a magical effect that lies on no creature, or an object | 1 |
| ending Exhaustion, a curse or a reduction, which the record does not have | 1 |
| ending an effect with Holy Water | 1 |
| ending the effect at will | 1 |
| half of another Speed than walking | 1 |
| imbuing another weapon than the first one of the sheet | 1 |
| leaving a lower roll as it is | 1 |
| legendaryActions: Psychic Drain (text only) | 1 |
| letting go of the blade, and evoking it again | 1 |
| moving a part of the bonus to the Armor Class | 1 |
| moving half its Speed after a Critical Hit | 1 |
| removing the Poisoned condition for 5 points of the pool | 1 |
| sending it away for a while, its senses and touch spells through it | 1 |
| sending the attack on for a Focus Point | 1 |
| spending more than 5 at once, which adds nothing | 1 |
| the Dexterity save and the Reaction of a creature that the wall would close in, which the record does not have | 1 |
| the action to break free with a Strength (Athletics) check, which the record does not have | 1 |
| the attacks of a stat block, which do not say whether they are Monk weapons | 1 |
| the choice of making a creature Indifferent, which the record does not have | 1 |
| the command approach | 1 |
| the command drop | 1 |
| the command flee | 1 |
| the end of the spell when the caster moves so that a creature is forced through the barrier, which the record does not have | 1 |
| the form octopus: nobody brings a creature with uses of its own | 1 |
| the weapon that it drops, with which it cannot attack any more | 1 |
| trait Berserk: calming it down | 1 |
| trait Confer Fire Resistance: it may protect its rider | 1 |
| trait Shark Telepathy: it may command sharks | 1 |
| trait Spell Storing: spells it may cast | 1 |
| trait Stake to the Heart: driving a weapon into the heart of a vampire that is Incapacitated | 1 |
| using a magic item that asks for the Magic action | 1 |
| using it without hurting anybody | 1 |
