# Census of the content language

Written by `tools/port/port.py`. Do not edit.

1020 different records in 17 record kinds: statBlock 330, spell 291, class_feature 167, magic_item 83, weapon 38, species_trait 32, feat 13, armor 12, class 12, subclass 12, species 9, mastery 8, background 4, armor_template 3, weapon_template 3, shield_template 2, shield 1.

* 871 different strings stand in a field called `kind`.
* 17 of them are record kinds, 1 is a provenance (`srd-5.2.1`).
* 854 are node kinds, words of the rule language, in 301 positions. None is an id. Ids stand in `id`, `unitId`, `spellId`, `holeId` and the like.
* 502 node kinds are used by one record only, 638 by three or fewer.
* `census.tsv` has every path with every field: 5913 lines.

## Monster entries

| List | Form | Entries |
|---|---|--:|
| actions | attack_roll | 406 |
| actions | multiattack | 106 |
| actions | save | 48 |
| actions | spellcasting | 51 |
| actions | textOnly | 197 |
| bonusActions | action_option | 8 |
| bonusActions | spellcasting | 9 |
| bonusActions | textOnly | 58 |
| legendaryActions | textOnly | 82 |
| reactions | textOnly | 24 |
| traits | textOnly | 225 |
| traits | typed | 112 |

361 of 989 procedures are `textOnly`, in 163 of 330 stat blocks. Traits: 225 text, 112 typed.

## Node kinds

Records that use the word, and the fields it stands in.

| Kind | Records | Positions |
|---|--:|---|
| `none` | 505 | `resourceRefs` 330, `communication` 130, `onSuccess` 65, `magic_item:destruction` 46, `effects[]` 29, `onMiss[]` 18, `class:toolProficiencies` 8, `destruction` 7, … (12) |
| `fixed` | 444 | `amount` 370, `resistances` 69, `dc` 56, `spellSaveDc` 49, `cap` 41, `regain` 17, `vulnerabilities` 14, `skillFilter` 12, … (20) |
| `damage` | 398 | `onHit[]` 331, `onFail` 88, `effects[]` 23, `effect` 9, `onFailAgain` 1, `otherwise` 1 |
| `attack_roll` | 338 | `procedure` 319, `phases[]` 15, `effect` 2, `effects[]` 2, `initialPhase` 2, `next[]` 1 |
| `literal` | 334 | `feet` 334, `hp` 331, `value` 330, `attackBonus` 319, `count` 106, `spellAttackBonus` 13, `ac` 1 |
| `walk` | 334 | `speeds[]` 334 |
| `executable` | 321 | `actions[]` 321, `bonusActions[]` 17 |
| `action` | 230 | `castingTime` 230, `cost` 2 |
| `hole` | 219 | `attachment` 211, `damageType` 12, `abilityFilter` 2, `saveAbilityFilter` 1, `target` 1 |
| `darkvision` | 203 | `senses[]` 202, `sensorSenses[]` 1 |
| `spoken_and_understood` | 180 | `communication` 180 |
| `point` | 176 | `range` 176 |
| `named` | 163 | `languages` 163, `additionallyUnderstoodButCannotSpeak` 4, `requiresLanguageUnderstanding` 1 |
| `textOnly` | 163 | `actions[]` 120, `bonusActions[]` 55, `entries[]` 30, `reactions[]` 24 |
| `direct` | 162 | `phases[]` 152, `initialPhase` 10 |
| `target` | 136 | `value` 135, `attachment` 1 |
| `concentration` | 122 | `duration` 122, `base` 1 |
| `some` | 122 | `resourceRefs` 122 |
| `caster_spell_save_dc` | 114 | `dc` 114 |
| `save_gate` | 114 | `phases[]` 75, `effect` 32, `initialPhase` 20, `effects[]` 2, `phase` 1 |
| `fly` | 109 | `speeds[]` 108, `alternatives[]` 1 |
| `self` | 109 | `attachment` 78, `range` 63, `origin` 21 |
| `multiattack` | 106 | `procedure` 106 |
| `timed` | 103 | `duration` 103, `base` 1 |
| `half_damage` | 97 | `onSuccess` 96, `reduction` 1 |
| `instantaneous` | 87 | `duration` 87 |
| `recharge` | 86 | `limit` 86 |
| `area` | 84 | `value` 60, `attachment` 23, `anchor` 1 |
| `blindsight` | 82 | `senses[]` 82 |
| `apply_condition` | 72 | `onFail` 29, `effects[]` 26, `onHit[]` 17, `onFailureCount` 2, `onFailAgain` 1 |
| `bonus_action` | 68 | `activationCost` 35, `castingTime` 22, `cost` 11, `commandCost` 3, `to` 2 |
| `linear_per_level` | 64 | `amount` 55, `cap` 3, `delta` 3, `ac` 2, `hp` 2, `radiusFeet` 2, `count` 1, `slamDamage` 1 |
| `swim` | 64 | `speeds[]` 64 |
| `passive` | 61 | `trigger` 61 |
| `daily` | 60 | `limit` 60 |
| `point_within_range` | 60 | `origin` 60 |
| `touch` | 57 | `range` 57 |
| `climb` | 53 | `speeds[]` 51, `abilityCheckTrigger` 1, `alternatives[]` 1 |
| `spellcasting` | 53 | `procedure` 53 |
| `limited` | 50 | `groups[]` 50 |
| `at_will` | 49 | `groups[]` 49 |
| `composite` | 48 | `onFail` 37, `effects[]` 8, `effect` 3, `onFailure` 1, `onHit[]` 1, `onMatch` 1 |
| `save` | 48 | `procedure` 48 |
| `standard_action` | 48 | `activationCost` 36, `cost` 10, `from` 2 |
| `use_count` | 40 | `resource` 40 |
| `dice` | 39 | `weapon:damage` 37, `damage` 7, `bonus` 2 |
| `modify_roll_advantage` | 38 | `effects[]` 15, `grants[]` 11, `effect` 10, `fallback` 1, `onHit[]` 1, `onSuccess` 1 |
| `alternatives` | 36 | `size` 36 |
| `choice` | 35 | `value` 16, `shape` 8, `proficiency` 5, `class:toolProficiencies` 2, `species:size` 2, `creatureType` 1, `skillFilter` 1, `typeChoice` 1 |
| `cone` | 34 | `area` 27, `shape` 5, `areaOverride` 1, `options[]` 1 |
| `saving_throw_advantage_against_spell_or_other_magical_effect` | 34 | `effect` 34 |
| `sphere` | 34 | `shape` 30, `options[]` 3, `area` 1 |
| `choose_success_on_failed_saving_throw` | 32 | `effect` 32 |
| `named_plus_other_languages` | 32 | `languages` 32 |
| `long_rest` | 31 | `resetCadence` 24, `changeOn` 10, `createdSlotExpiry` 2, `knownFormChange` 1 |
| `grant_spell_access` | 29 | `grants[]` 17, `effects[]` 12 |
| `line` | 29 | `area` 22, `shape` 5, `options[]` 2 |
| `attack_outcome` | 28 | `trigger` 28 |
| `once_per_turn` | 28 | `usageLimit` 28 |
| `grapple_target` | 27 | `onHit[]` 27 |
| `lair_bonus` | 27 | `uses` 27 |
| `minutes` | 27 | `castingTime` 27 |
| `permanent_on_empty` | 27 | `magic_item:destruction` 27 |
| `threshold_tiers` | 27 | `amount` 14, `cap` 7, `die` 2, `bonus` 1, `count` 1, `damageDie` 1, `delta` 1, `feet` 1, … (9) |
| `grant_feat` | 26 | `grants[]` 26 |
| `fixed_dice` | 25 | `delta` 25 |
| `dawn` | 23 | `resetCadence` 17, `recharge` 6 |
| `linear` | 23 | `count` 23 |
| `holding_item` | 22 | `condition` 22 |
| `modify_roll_numeric` | 22 | `grants[]` 14, `effect` 4, `effects[]` 2, `onFail` 2 |
| `burrow` | 21 | `speeds[]` 21 |
| `charge_pool` | 21 | `resource` 15, `pool` 6 |
| `drink_or_administer` | 21 | `recipient` 21 |
| `apply_condition_if_target_size_at_most` | 20 | `onHit[]` 20 |
| `grant_resistance` | 20 | `grants[]` 10, `effects[]` 7, `effect` 3 |
| `understood_but_cannot_speak` | 20 | `communication` 20 |
| `wearing_item` | 19 | `condition` 18, `predicates[]` 2 |
| `attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target` | 18 | `effect` 18 |
| `all_of` | 17 | `class:primaryAbilities` 11, `condition` 6 |
| `on_caster_spends_action` | 17 | `trigger` 16, `repeatAttack` 1 |
| `coin_grant` | 16 | `class:startingEquipment[]` 12, `background:startingEquipment[]` 4 |
| `cube` | 16 | `shape` 15, `options[]` 1, `section` 1 |
| `draft_owned_item` | 16 | `items[]` 16 |
| `item_bundle` | 16 | `class:startingEquipment[]` 12, `background:startingEquipment[]` 4 |
| `straight_movement_rider` | 16 | `onHit[]` 16 |
| `truesight` | 16 | `senses[]` 16 |
| `unit_ref` | 15 | `items[]` 15 |
| `weapon_category` | 15 | `class:weaponProficiencies[]` 12, `proficiencies[]` 5, `fixed[]` 1, `weaponFilter` 1 |
| `on_creature_enters_area` | 14 | `trigger` 14 |
| `grant_sense` | 13 | `grants[]` 9, `effects[]` 4 |
| `grant_speed` | 13 | `effects[]` 8, `grants[]` 5 |
| `modify_ac` | 13 | `grants[]` 7, `effects[]` 5, `effect` 1 |
| `object` | 13 | `value` 11, `anchor` 1, `target` 1 |
| `source_next_turn_start` | 13 | `expiresAt` 13 |
| `two_handed` | 13 | `weapon:properties[]` 13 |
| `concentration_requirement` | 12 | `deltas[]` 12 |
| `gear` | 12 | `thrownWeapon` 12 |
| `heal_hp` | 12 | `effects[]` 9, `healing` 2, `effect` 1 |
| `location` | 12 | `attachment` 7, `value` 5 |
| `temporary_hit_points` | 12 | `deltas[]` 12 |
| `transformation_form_creature_type_limit` | 12 | `deltas[]` 12 |
| `armor_category` | 11 | `proficiencies[]` 8, `fixed[]` 3 |
| `charge_cast` | 11 | `mode` 11 |
| `damage_with_alternative` | 11 | `onHit[]` 11 |
| `emanation` | 11 | `shape` 11 |
| `on_creature_ends_turn_in_area` | 11 | `trigger` 11 |
| `remove_condition` | 11 | `effects[]` 9, `onPass` 2, `onSuccess` 1 |
| `ammunition` | 10 | `weapon:properties[]` 9, `weapon_template:weaponApplicability` 1 |
| `area_is_difficult_terrain` | 10 | `effect` 7, `effects[]` 3 |
| `last_charge_roll` | 10 | `magic_item:destruction` 10 |
| `never` | 10 | `resetCadence` 10 |
| `target_next_turn_end` | 10 | `expiresAt` 9, `repeatsSaveAt` 1 |
| `walk_speed` | 10 | `feet` 10 |
| `ability_modifier` | 9 | `cap` 4, `count` 2, `delta` 2, `attackRollBonus` 1 |
| `emit_bright_and_dim_illumination` | 9 | `effect` 7, `effects[]` 2 |
| `heavy` | 9 | `weapon:properties[]` 9 |
| `hours` | 9 | `castingTime` 9 |
| `modify_damage_numeric` | 9 | `grants[]` 6, `effects[]` 3 |
| `reposition_attachment` | 9 | `effect` 7, `effects[]` 2 |
| `set_ability_score` | 9 | `effects[]` 6, `grants[]` 3 |
| `trained` | 9 | `class:armorTraining` 9 |
| `action_option` | 8 | `procedure` 8 |
| `class_level` | 8 | `changeOn` 7, `bonus` 1 |
| `class_level_total_choices` | 8 | `choiceCount` 5, `choose` 2, `knownForms` 1 |
| `cylinder` | 8 | `shape` 7, `options[]` 1 |
| `end_current_effect` | 8 | `onSuccess` 3, `onPass` 2, `onSuccessCount` 2, `alreadyAtDestination` 1 |
| `light` | 8 | `weapon:properties[]` 8 |
| `permanent` | 8 | `duration` 8 |
| `skill` | 8 | `options[]` 8 |
| `add_attack_damage_dice` | 7 | `effect` 5, `damage` 2 |
| `catalog_ref` | 7 | `creature` 4, `newForm` 3 |
| `create_object` | 7 | `effects[]` 7 |
| `flying_does_not_provoke_opportunity_attacks` | 7 | `effect` 7 |
| `grant_proficiency` | 7 | `grants[]` 7 |
| `grant_spell_free_casts` | 7 | `grants[]` 7 |
| `leveled_spell_slots` | 7 | `spellSlotProjection` 7 |
| `modify_ability_score` | 7 | `effects[]` 5, `grants[]` 2 |
| `on_area_moves_into_creature_space` | 7 | `trigger` 7 |
| `prepared_from_class_spell_list` | 7 | `preparedAccess` 7 |
| `scale_attack_count` | 7 | `grants[]` 7 |
| `source_is_bloodied` | 7 | `when` 7 |
| `target_damaged_by_caster_or_ally` | 7 | `earlyEnd[]` 7 |
| `target_saving_throw` | 7 | `onHit[]` 7 |
| `thrown` | 7 | `weapon:properties[]` 7 |
| `versatile` | 7 | `weapon:properties[]` 7 |
| `wall_volume` | 7 | `options[]` 5, `shape` 2 |
| `ability_check_gate` | 6 | `effect` 5, `phases[]` 1 |
| `area_is_heavily_obscured` | 6 | `effect` 5, `effects[]` 1 |
| `caster_recasts_spell` | 6 | `earlyEnd[]` 6 |
| `class_spellcasting_spell_save_dc` | 6 | `dc` 4, `effectSaveDc` 2 |
| `finesse` | 6 | `weapon:properties[]` 6 |
| `finish_rest` | 6 | `when` 4, `trigger` 2 |
| `force_move` | 6 | `effects[]` 5, `onFail` 1 |
| `forced_movement` | 6 | `onHit[]` 6 |
| `grant_condition_immunity` | 6 | `effects[]` 3, `grants[]` 2, `effect` 1 |
| `grant_temp_hp` | 6 | `effects[]` 5, `effect` 1 |
| `list_prepared_spellcasting_progression_creation` | 6 | `class:spellcasting` 6 |
| `loading` | 6 | `weapon:properties[]` 6 |
| `modify_speed` | 6 | `grants[]` 3, `effects[]` 2, `onHit[]` 1 |
| `no_action_required` | 6 | `commandCost` 6 |
| `once_until_rest_finished` | 6 | `limit` 6 |
| `proficiency_bonus` | 6 | `cap` 4, `amount` 1, `count` 1, `delta` 1 |
| `reaction` | 6 | `castingTime` 4, `activationCost` 2 |
| `tremorsense` | 6 | `senses[]` 6 |
| `all` | 5 | `languages` 5 |
| `attack_roll_and_ability_check_disadvantage_in_sunlight` | 5 | `effect` 5 |
| `class_list` | 5 | `magic_item:attunementRestriction` 5 |
| `class_proficient_weapons` | 5 | `eligibleWeapons` 5 |
| `create_illusion` | 5 | `effect` 3, `effects[]` 1, `onFail` 1 |
| `detect` | 5 | `effects[]` 5 |
| `fixed_duration` | 5 | `lifecycle` 5 |
| `grant_expertise` | 5 | `grants[]` 5 |
| `known_cantrips_from_class_spell_list` | 5 | `cantripAccess` 5 |
| `medium_dex_max_2` | 5 | `armor:acFormula` 5 |
| `modify_ac_set_base` | 5 | `grants[]` 4, `effect` 1 |
| `not_wearing_armor` | 5 | `predicates[]` 3, `condition` 2 |
| `not_wielding_shield` | 5 | `predicates[]` 5 |
| `on_attached_turn_start` | 5 | `trigger` 5 |
| `partial_short_full_long` | 5 | `resetCadence` 5 |
| `reach` | 5 | `weapon:properties[]` 5 |
| `set_speed` | 5 | `effects[]` 1, `grants[]` 1, `onSuccess` 1, `otherwise` 1, `speed` 1 |
| `study` | 5 | `activationCost` 5 |
| `transform_target` | 5 | `effect` 2, `effects[]` 2, `onFail` 2 |
| `two_scores` | 5 | `methods[]` 5 |
| `unarmored` | 5 | `predicates[]` 3, `condition` 2 |
| `unlimited` | 5 | `cap` 3, `range` 2 |
| `up_to` | 5 | `distance` 5 |
| `area_dispersed_by_strong_wind` | 4 | `earlyEnd[]` 4 |
| `choose_one` | 4 | `choice` 3, `optionChoice` 1 |
| `choose_one_from` | 4 | `damageType` 2, `resistances` 2 |
| `class_level_table` | 4 | `dice` 4 |
| `conditional_bonus_damage` | 4 | `onHit[]` 3, `effects[]` 1 |
| `create_sensor` | 4 | `effects[]` 2, `effect` 1, `onFail` 1 |
| `effect_of_spell` | 4 | `effects[]` 4 |
| `fixed_number` | 4 | `delta` 4 |
| `forms_only` | 4 | `availability` 4 |
| `grant_class_level_prepared_spell_access` | 4 | `grants[]` 4 |
| `grant_spell_access_choice` | 4 | `grants[]` 4 |
| `heavy_fixed` | 4 | `armor:acFormula` 4 |
| `hit_by_attack_roll` | 4 | `trigger` 3, `triggers[]` 1 |
| `ignite_objects` | 4 | `effects[]` 2, `effect` 1, `onHit[]` 1 |
| `modify_max_hp` | 4 | `effects[]` 2, `grants[]` 2 |
| `on_caster_turn_start` | 4 | `trigger` 4 |
| `on_creature_starts_turn_in_area` | 4 | `trigger` 4 |
| `owned_skill_proficiencies_without_expertise` | 4 | `skills` 4 |
| `same_choice_as` | 4 | `damageType` 3, `saveAbilityFilter` 1 |
| `selected_tool_proficiency` | 4 | `items[]` 4 |
| `short_or_long_rest` | 4 | `resetCadence` 4 |
| `spell_ends` | 4 | `revertTriggers[]` 4 |
| `spell_slot` | 4 | `spend` 3, `spendOptions[]` 1 |
| `start_burning` | 4 | `onHit[]` 4 |
| `target_casts_spell` | 4 | `earlyEnd[]` 4 |
| `target_deals_damage` | 4 | `earlyEnd[]` 4 |
| `target_makes_attack_roll` | 4 | `earlyEnd[]` 4 |
| `three_scores` | 4 | `methods[]` 4 |
| `tool` | 4 | `proficiencies[]` 2, `equipment` 1, `fixed[]` 1, `options[]` 1 |
| `any_armor` | 3 | `armor_template:armorApplicability` 3 |
| `area_movement_cost_multiplier` | 3 | `effect` 2, `effects[]` 1 |
| `attach_to_target` | 3 | `onHit[]` 3 |
| `attack_roll_had_advantage` | 3 | `when` 3 |
| `audible` | 3 | `effects[]` 2, `signals[]` 1 |
| `block_line_of_sight` | 3 | `effect` 3 |
| `block_travel` | 3 | `effect` 3, `effects[]` 1 |
| `caster_derived` | 3 | `attackBonus` 3 |
| `choice_table` | 3 | `damageType` 3 |
| `choose` | 3 | `condition` 3 |
| `class_feature_ability_save_dc` | 3 | `effectSaveDc` 3 |
| `composite_ongoing` | 3 | `effect` 3 |
| `decrease_hit_point_maximum_by_damage_taken` | 3 | `onHit[]` 3 |
| `elapsed_days` | 3 | `resetCadence` 3 |
| `grant_extra_action` | 3 | `effects[]` 3 |
| `half_speed` | 3 | `distance` 3 |
| `has_condition` | 3 | `predicate` 3 |
| `light_dex` | 3 | `armor:acFormula` 3 |
| `move_area` | 3 | `effect` 3 |
| `on_caster_turn_end` | 3 | `trigger` 3 |
| `on_creature_studies` | 3 | `trigger` 3 |
| `one_score` | 3 | `methods[]` 3 |
| `remote_perception` | 3 | `effects[]` 2, `effect` 1 |
| `restrict_action_usage` | 3 | `effects[]` 3 |
| `returns` | 3 | `thrownWeapon` 3 |
| `set_speed_ratio` | 3 | `effects[]` 2, `effect` 1 |
| `source_item` | 3 | `weaponFilter` 3 |
| `source_next_turn_end` | 3 | `expiresAt` 3 |
| `specific_item` | 3 | `weaponFilter` 3 |
| `specific_tool` | 3 | `background:toolProficiency` 3 |
| `spellcaster` | 3 | `magic_item:attunementRestriction` 3 |
| `spellcasting_ability_choice` | 3 | `spellcastingAbilityChoice` 3 |
| `suppress_condition_benefit` | 3 | `effect` 1, `effects[]` 1, `onHit[]` 1 |
| `take_standard_action` | 3 | `effect` 1, `effects[]` 1, `onFail` 1 |
| `target_effect_escape_action` | 3 | `effects[]` 3 |
| `target_limit` | 3 | `deltas[]` 3 |
| `target_takes_damage` | 3 | `earlyEnd[]` 3 |
| `trained_shield_bonus` | 3 | `shield_template:armorClassProjection` 2, `shield:armorClassProjection` 1 |
| `transport_exile` | 3 | `effects[]` 3 |
| `water_breathing` | 3 | `effects[]` 3 |
| `zero_hp` | 3 | `revertTriggers[]` 3 |
| `all_abilities` | 2 | `abilityScope` 2 |
| `all_damage_types` | 2 | `damageType` 2 |
| `all_expended_uses` | 2 | `recovers` 2 |
| `allow_only` | 2 | `restriction` 2 |
| `any_of` | 2 | `class:primaryAbilities` 1, `trigger` 1 |
| `apply_conditions` | 2 | `onFail` 2 |
| `area_has_strong_wind` | 2 | `effect` 1, `effects[]` 1 |
| `area_is_lightly_obscured` | 2 | `effect` 1, `effects[]` 1 |
| `armor_class_already_includes_effect` | 2 | `deltas[]` 2 |
| `attack_count` | 2 | `attackLimit` 2 |
| `attack_damage_reduction` | 2 | `modifiers[]` 2 |
| `attack_rolls_against_target` | 2 | `protections[]` 2 |
| `base_plus_dex` | 2 | `formula` 2 |
| `block_ethereal_travel` | 2 | `effect` 2 |
| `block_magical_targeting_and_aoe` | 2 | `effect` 2 |
| `block_projectiles` | 2 | `effect` 1, `passiveEffects[]` 1 |
| `break_concentration` | 2 | `effects[]` 2 |
| `cannot_be_dispelled_by_spell` | 2 | `effect` 2 |
| `caster_may_force_target_save` | 2 | `saveApplication` 2 |
| `caster_turn_start` | 2 | `expiresOn` 2 |
| `century` | 2 | `resetCadence` 2 |
| `choose_effect_mode` | 2 | `effect` 1, `onFail` 1 |
| `circle` | 2 | `shape` 2 |
| `class_feature_point_pool` | 2 | `spend` 1, `spends` 1 |
| `class_level_additional_choices` | 2 | `choiceCount` 2 |
| `class_level_multiplier` | 2 | `pool` 1, `reduction` 1 |
| `clubOrQuarterstaff` | 2 | `weapon:attachedWeaponAttackOverrideEligibility` 2 |
| `condition` | 2 | `suppressedBy[]` 2 |
| `condition_active` | 2 | `revertTriggers[]` 1, `suppressedBy[]` 1 |
| `condition_immunity` | 2 | `grant` 2 |
| `conditional_by_current_hp` | 2 | `effects[]` 2 |
| `creature_type` | 2 | `activationFilter` 1, `autoFailIfTarget` 1 |
| `cumulative_percent_per_cast_after_first` | 2 | `noAnswerChance` 2 |
| `decrease_speed` | 2 | `onHit[]` 2 |
| `different_creature_near_first_target` | 2 | `target` 2 |
| `dismissed_by_target` | 2 | `revertTriggers[]` 2 |
| `duration_override` | 2 | `deltas[]` 2 |
| `effect_termination` | 2 | `deltas[]` 2 |
| `emanation_aura_member_grant` | 2 | `additions[]` 2 |
| `emit_dim_illumination` | 2 | `effect` 1, `effects[]` 1 |
| `end_of_next_turn` | 2 | `expiresOn` 2 |
| `expended_spell_slots_by_combined_level` | 2 | `recovers` 2 |
| `flat_plus_spell_slot_level` | 2 | `amount` 1, `bonus` 1 |
| `follow_up_attack` | 2 | `effect` 1, `followUpAttack` 1 |
| `free` | 2 | `activationCost` 2 |
| `grant_creature_communication` | 2 | `effects[]` 2 |
| `grant_damage_immunity` | 2 | `effects[]` 1, `grants[]` 1 |
| `grant_language` | 2 | `grants[]` 2 |
| `grant_language_choice` | 2 | `grants[]` 2 |
| `grant_language_understanding` | 2 | `effects[]` 2 |
| `ground_square` | 2 | `shape` 2 |
| `half_class_level_rounded_up` | 2 | `combinedLevelCap` 2 |
| `heroic_inspiration` | 2 | `grant` 2 |
| `inline` | 2 | `creature` 2 |
| `linked` | 2 | `amount` 1, `delta` 1 |
| `mark` | 2 | `value` 2 |
| `mixed` | 2 | `class:multiclassProficiencies` 2 |
| `modify_save_dc` | 2 | `effects[]` 1, `grants[]` 1 |
| `movement_does_not_provoke_opportunity_attacks` | 2 | `effect` 2 |
| `negate_named_effect` | 2 | `effects[]` 1, `grants[]` 1 |
| `next_attack_roll_advantage` | 2 | `onHit[]` 2 |
| `next_attack_roll_disadvantage` | 2 | `onHit[]` 2 |
| `object_destroyed_by_spell` | 2 | `effect` 1, `passiveEffects[]` 1 |
| `on_affected_creature_spends_action` | 2 | `trigger` 2 |
| `on_attached_hit_by_attack_roll` | 2 | `trigger` 2 |
| `on_creature_ends_turn_within_distance_of_area` | 2 | `trigger` 2 |
| `on_creature_enters_distance_of_spatial_manifestation` | 2 | `trigger` 2 |
| `on_effect_starts` | 2 | `trigger` 2 |
| `one_class_feature_use` | 2 | `spend` 1, `spendOptions[]` 1 |
| `one_expended_class_feature_use` | 2 | `gain` 2 |
| `prevent_drop_to_0_hp` | 2 | `effect` 2 |
| `prevent_spellcasting_and_magic_actions` | 2 | `effect` 1, `passiveEffects[]` 1 |
| `reduce_by` | 2 | `exhaustion` 2 |
| `reduce_damage_taken` | 2 | `effect` 1, `grants[]` 1 |
| `repeat_save_counter` | 2 | `effects[]` 1, `onFail` 1 |
| `repeated_casts` | 2 | `permanentAfter` 2 |
| `replace_attack` | 2 | `activationCost` 2 |
| `revive_dead_creature` | 2 | `effects[]` 2 |
| `same_table_choice_as` | 2 | `damageType` 2 |
| `saving_throw_damage` | 2 | `trigger` 2 |
| `slot_tiered` | 2 | `duration` 2 |
| `sneak_attack_damage_dice` | 2 | `cost` 2 |
| `source_moved_straight_toward_target` | 2 | `when` 2 |
| `spell_spatial_manifestation` | 2 | `value` 2 |
| `takes_damage_from_creature` | 2 | `trigger` 2 |
| `target_cr_or_level` | 2 | `crBound` 2 |
| `target_drops_to_0_hp` | 2 | `onEvent` 2 |
| `teleport` | 2 | `effects[]` 2 |
| `temp_hp_depleted` | 2 | `revertTriggers[]` 2 |
| `tool_category` | 2 | `options[]` 2 |
| `unit_ref_with_spellcasting_focus` | 2 | `items[]` 2 |
| `visible_unoccupied_space_within_range` | 2 | `placement` 2 |
| `wall_ring` | 2 | `options[]` 2 |
| `weapon_category_with_properties` | 2 | `class:weaponProficiencies[]` 2 |
| `within_feet_of_attachment` | 2 | `relativePosition` 2 |
| `ability_check` | 1 | `escape` 1 |
| `ability_check_reduction` | 1 | `modifiers[]` 1 |
| `ability_check_to_move_in_area` | 1 | `effect` 1 |
| `ability_check_using_own_proficiency` | 1 | `appliesTo` 1 |
| `ability_modifier_plus_class_level` | 1 | `amount` 1 |
| `ability_plus_proficiency` | 1 | `dc` 1 |
| `across_surface` | 1 | `layering` 1 |
| `activation` | 1 | `when` 1 |
| `activation_alternate_cost` | 1 | `additions[]` 1 |
| `after_trigger` | 1 | `availability` 1 |
| `all_curses_affecting_target_end` | 1 | `removal` 1 |
| `allow_designated_creatures_safe_passage` | 1 | `effect` 1 |
| `allow_reaction_stand_up` | 1 | `effects[]` 1 |
| `allowed_at_class_level` | 1 | `flySpeed` 1 |
| `alter_item_kind` | 1 | `effects[]` 1 |
| `alter_nonliving_material_sensation` | 1 | `minorSensation` 1 |
| `another_visible_creature_within_range` | 1 | `targetSelection` 1 |
| `any` | 1 | `autoSuccessIfTarget` 1 |
| `any_liquid_surface` | 1 | `surfaceScope` 1 |
| `any_melee_weapon` | 1 | `weapon_template:weaponApplicability` 1 |
| `any_weapon` | 1 | `weapon_template:weaponApplicability` 1 |
| `appearance_options` | 1 | `deltas[]` 1 |
| `application_timing` | 1 | `deltas[]` 1 |
| `apply_condition_for_duration` | 1 | `onFailByFiveOrMore` 1 |
| `apply_condition_until_end_turn_save` | 1 | `onFail` 1 |
| `apply_condition_until_long_rest_save` | 1 | `onHit[]` 1 |
| `apply_condition_until_repeated_save` | 1 | `onFail` 1 |
| `apply_condition_until_timed_save` | 1 | `onFail` 1 |
| `apply_condition_while_in_area_or_until_escape` | 1 | `onFail` 1 |
| `area_anchor_or_layering_requirement` | 1 | `effect` 1 |
| `area_emits_dim_light` | 1 | `effect` 1 |
| `area_is_magical_darkness` | 1 | `effect` 1 |
| `area_of_silence` | 1 | `effect` 1 |
| `area_section_burns_away` | 1 | `effect` 1 |
| `area_target` | 1 | `targetShape[]` 1 |
| `assign_courier_task` | 1 | `onFail` 1 |
| `at_hp_threshold` | 1 | `predicate` 1 |
| `attached_bond_exceeds_range` | 1 | `earlyEnd[]` 1 |
| `attached_bond_within_range` | 1 | `predicate` 1 |
| `attack_ability_modifier` | 1 | `amount` 1 |
| `attack_damage_roll` | 1 | `trigger` 1 |
| `attack_hit` | 1 | `damageSourceFilter` 1 |
| `attack_roll_advantage_against_creature_missing_hit_points` | 1 | `effect` 1 |
| `attack_roll_advantage_while_bloodied` | 1 | `effect` 1 |
| `attack_roll_against_self_disadvantage_unless_incapacitated` | 1 | `effect` 1 |
| `attack_roll_and_saving_throw_advantage_while_bloodied` | 1 | `effect` 1 |
| `attack_roll_disadvantage_in_bright_light` | 1 | `effect` 1 |
| `attack_roll_reduction` | 1 | `modifiers[]` 1 |
| `available_spell_slot_level` | 1 | `maximumSpellLevel` 1 |
| `bardic_inspiration_die` | 1 | `reduction` 1 |
| `base_plus_dex_cha` | 1 | `formula` 1 |
| `base_plus_dex_con` | 1 | `formula` 1 |
| `base_plus_dex_wis` | 1 | `formula` 1 |
| `becomes_nonmagical_on_hit` | 1 | `destruction` 1 |
| `between_solid_masses` | 1 | `anchor` 1 |
| `block_divination_targeting_and_scrying_perception` | 1 | `effects[]` 1 |
| `block_flying_movement` | 1 | `effect` 1 |
| `block_gases_and_gaseous_creatures` | 1 | `effect` 1 |
| `block_magical_condition` | 1 | `effects[]` 1 |
| `block_magical_speed_reduction` | 1 | `effects[]` 1 |
| `block_max_hp_reduction` | 1 | `effect` 1 |
| `block_reanimation` | 1 | `effects[]` 1 |
| `block_teleport_and_planar_travel` | 1 | `effect` 1 |
| `bond_objects` | 1 | `effects[]` 1 |
| `bonus_action_defensive_modes` | 1 | `battleExecution` 1 |
| `bonus_action_mobility_modes` | 1 | `battleExecution` 1 |
| `bonus_action_unarmed_strike_sequence` | 1 | `battleExecution` 1 |
| `bound_companion` | 1 | `companionLifecycle` 1 |
| `bury_in_rubble` | 1 | `effects[]` 1 |
| `camouflaged_area_recognition` | 1 | `authoredConditionalMechanics[]` 1 |
| `cantrip_damage_temporary_hit_points` | 1 | `improvement` 1 |
| `cantrip_range_increase` | 1 | `improvement` 1 |
| `cap_attack_action_attacks` | 1 | `effects[]` 1 |
| `caster_ability_modifier` | 1 | `capacity` 1 |
| `caster_defined_glyph_trigger` | 1 | `trigger` 1 |
| `caster_defined_visual_or_audible_condition` | 1 | `events[]` 1 |
| `caster_directed_movement` | 1 | `effects[]` 1 |
| `caster_drops_to_0_hp` | 1 | `earlyEnd[]` 1 |
| `caster_finishes_long_rest` | 1 | `familiarDismissal` 1 |
| `caster_heal_link` | 1 | `effect` 1 |
| `caster_lets_go_of_attached_weapon` | 1 | `earlyEnd[]` 1 |
| `caster_shared_resistance` | 1 | `effect` 1 |
| `caster_spell_slot_restores_hit_points` | 1 | `trigger` 1 |
| `caster_target_bond` | 1 | `attachment` 1 |
| `caster_within_feet_of_attachment` | 1 | `predicate` 1 |
| `challengeRatingZeroBeast` | 1 | `additionalNormalFormEligibility` 1 |
| `challenge_rating_not_equal` | 1 | `autoSuccessIfTarget` 1 |
| `choose_action_or_bonus_action_each_turn` | 1 | `effects[]` 1 |
| `choose_new_target_or_lose` | 1 | `onFail` 1 |
| `choose_only_one` | 1 | `turnBehavior` 1 |
| `chosen_creatures_of_type_within_range` | 1 | `targetSelection` 1 |
| `class_feature` | 1 | `requiredActiveFeature` 1 |
| `class_feature_acquisition` | 1 | `timing` 1 |
| `class_feature_options` | 1 | `optionSource` 1 |
| `class_feature_points` | 1 | `gain` 1, `spend` 1 |
| `class_spell_school` | 1 | `spellFilter` 1 |
| `class_spellcasting_spellbook` | 1 | `spellbookSource` 1 |
| `clean_or_soil_object` | 1 | `cleanOrSoil` 1 |
| `climb_anchor` | 1 | `access` 1 |
| `clockwork_device` | 1 | `object` 1 |
| `closeable_object` | 1 | `closeableObject` 1 |
| `closest_unoccupied_space_to_entry_location` | 1 | `placement` 1 |
| `collapse_and_end_effect` | 1 | `unmetOutcome` 1 |
| `collapse_structure` | 1 | `effects[]` 1 |
| `compelled_dash_away_each_turn` | 1 | `effects[]` 1 |
| `compelled_target_next_turn` | 1 | `onFail` 1 |
| `condition_end` | 1 | `abilityCheckTrigger` 1 |
| `condition_immunity_while_active` | 1 | `additions[]` 1 |
| `condition_persists_after_full_duration` | 1 | `effects[]` 1 |
| `conditions_end_on_activation` | 1 | `additions[]` 1 |
| `container_storage` | 1 | `grants[]` 1 |
| `create_extradimensional_space` | 1 | `effects[]` 1 |
| `create_hand_sized_trinket_or_illusion` | 1 | `minorCreation` 1 |
| `create_phantasmal_illusion` | 1 | `onFail` 1 |
| `created_spell_slot` | 1 | `gain` 1 |
| `created_spell_slot_by_point_cost` | 1 | `gain` 1 |
| `created_substance_substitution` | 1 | `deltas[]` 1 |
| `creation_menu` | 1 | `maxReassertPerCast` 1 |
| `creature_casts_spell` | 1 | `trigger` 1 |
| `creature_exemption_list` | 1 | `filters[]` 1 |
| `creature_fails_saving_throw` | 1 | `trigger` 1 |
| `creature_falls` | 1 | `trigger` 1 |
| `creature_location_sense` | 1 | `effects[]` 1 |
| `creature_makes_damage_roll` | 1 | `trigger` 1 |
| `creature_succeeds_ability_check` | 1 | `trigger` 1 |
| `creature_succeeds_attack_roll` | 1 | `trigger` 1 |
| `creature_type_protection` | 1 | `effects[]` 1 |
| `creature_type_ward` | 1 | `effect` 1 |
| `cube_cluster` | 1 | `shape` 1 |
| `cure_magical_contagions` | 1 | `effects[]` 1 |
| `current_turn_end` | 1 | `expiresAt` 1 |
| `curse_occurrence` | 1 | `onFail` 1 |
| `d20_test` | 1 | `trigger` 1 |
| `d20_test_disadvantage_in_sunlight` | 1 | `effect` 1 |
| `d20_test_roll_is` | 1 | `trigger` 1 |
| `damage_dealt` | 1 | `link` 1 |
| `damage_of_chosen_resistance_type` | 1 | `onHit[]` 1 |
| `damage_roll_has_duplicate_faces` | 1 | `when` 1 |
| `damage_roll_reduction` | 1 | `modifiers[]` 1 |
| `damage_structure` | 1 | `effects[]` 1 |
| `damage_taken` | 1 | `link` 1 |
| `deal_damage_to_creature_marked_by_your_spell` | 1 | `trigger` 1 |
| `deal_sneak_attack_damage` | 1 | `trigger` 1 |
| `deal_weapon_damage` | 1 | `effect` 1 |
| `deals_damage_type` | 1 | `spellFilter` 1 |
| `death` | 1 | `revertTriggers[]` 1 |
| `decrease_exhaustion` | 1 | `effect` 1 |
| `decrease_hit_point_maximum` | 1 | `onFail` 1 |
| `delayed_save` | 1 | `onFail` 1 |
| `deliver_mental_message` | 1 | `effects[]` 1 |
| `deliver_whispered_message` | 1 | `effects[]` 1 |
| `deny_opportunity_attack` | 1 | `onHit[]` 1 |
| `deny_opportunity_attacks` | 1 | `effect` 1 |
| `dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated` | 1 | `effect` 1 |
| `dice_plus_ability_modifier_plus_class_level` | 1 | `reduction` 1 |
| `different_creature_you_can_see` | 1 | `target` 1 |
| `dismiss_creature_to_home_plane` | 1 | `specialFunctions[]` 1 |
| `divination_omen` | 1 | `effects[]` 1 |
| `divination_question_answer` | 1 | `effects[]` 1 |
| `does_not_sleep` | 1 | `predicates[]` 1 |
| `douse_exposed_flames` | 1 | `effect` 1 |
| `drop_contents_out` | 1 | `onEnd` 1 |
| `drop_if_possible_else_disadvantage` | 1 | `onFailure` 1 |
| `druid_circle_land` | 1 | `choice` 1 |
| `durable_glyph_occurrence` | 1 | `occurrence` 1 |
| `duration_expires` | 1 | `revertTriggers[]` 1 |
| `effect_end_target_state` | 1 | `effects[]` 1 |
| `effect_turn` | 1 | `turnWindow` 1 |
| `effect_turn_range` | 1 | `turnWindow` 1 |
| `emanation_attack_roll_and_saving_throw_advantage` | 1 | `effect` 1 |
| `emanation_aura_radius` | 1 | `additions[]` 1 |
| `emit_bright_illumination` | 1 | `effect` 1 |
| `emit_dim_illumination_until_end_of_caster_next_turn` | 1 | `onHit[]` 1 |
| `enclose_target` | 1 | `onFail` 1 |
| `end_current_effect_at_area_height_zero` | 1 | `effect` 1 |
| `end_if_created_in_occupied_space` | 1 | `effect` 1 |
| `end_ongoing_spells` | 1 | `effects[]` 1, `onPass` 1 |
| `end_overlapping_spell_created_bright_or_dim_light` | 1 | `effect` 1 |
| `end_overlapping_spell_created_darkness` | 1 | `effect` 1 |
| `end_source_scoped_relevant_effects` | 1 | `specialFunctions[]` 1 |
| `enemy_reduced_to_zero_hit_points` | 1 | `trigger` 1 |
| `enters_area` | 1 | `events[]` 1 |
| `equal_to_spent_spell_slot_level` | 1 | `points` 1 |
| `equipment_on_person` | 1 | `requires` 1 |
| `escape_nonmagical_restraints` | 1 | `effects[]` 1 |
| `ethereal_phase` | 1 | `effects[]` 1 |
| `exact` | 1 | `creatureSizeFilter` 1 |
| `exactly` | 1 | `distance` 1 |
| `exclude` | 1 | `restriction` 1 |
| `exclude_already_targeted_in_same_cast` | 1 | `limits[]` 1 |
| `expended_pact_slots_up_to` | 1 | `recovers` 1 |
| `expended_points_up_to` | 1 | `recovers` 1 |
| `explosive_rune` | 1 | `explosiveRune` 1 |
| `failed_ability_check` | 1 | `trigger` 1 |
| `failed_saving_throw` | 1 | `trigger` 1 |
| `fall_at_end_of_next_turn_unless_reapplied` | 1 | `effects[]` 1 |
| `fall_damage_reduction` | 1 | `modifiers[]` 1 |
| `fall_to_ground` | 1 | `effect` 1 |
| `fall_when_effect_ends` | 1 | `effect` 1 |
| `familiar_form_catalog` | 1 | `creature` 1 |
| `feather_fall_mitigation` | 1 | `effects[]` 1 |
| `fixed_creature_type_mode_option` | 1 | `spellModeOverride` 1 |
| `flat` | 1 | `weapon:damage` 1 |
| `floor_damage_die_results` | 1 | `effect` 1 |
| `force_drop_item` | 1 | `effects[]` 1 |
| `force_fall` | 1 | `effects[]` 1 |
| `forced_reaction_movement` | 1 | `effects[]` 1 |
| `gm_choice` | 1 | `speeds[]` 1 |
| `gm_chosen_omen_table` | 1 | `adjudication` 1 |
| `gm_truthful_reply` | 1 | `answer` 1 |
| `grab_fixed_object` | 1 | `onSuccess` 1 |
| `gradual_fade` | 1 | `onSpellEnd` 1 |
| `grant_alternate_action_cost` | 1 | `effect` 1 |
| `grant_bonus_action_attack` | 1 | `grants[]` 1 |
| `grant_cover` | 1 | `effect` 1 |
| `grant_die_token` | 1 | `effects[]` 1 |
| `grant_hidden_language_messages` | 1 | `grants[]` 1 |
| `grant_land_choice_prepared_spell_access` | 1 | `grants[]` 1 |
| `grant_liquid_surface_traversal` | 1 | `effects[]` 1 |
| `grant_rest_benefit` | 1 | `effects[]` 1 |
| `grant_unarmed_strike_damage_type_choice` | 1 | `grants[]` 1 |
| `grant_weapon_attack_enhancement` | 1 | `effect` 1 |
| `half_class_level_rounded_down` | 1 | `cap` 1 |
| `half_class_level_rounded_down_hours` | 1 | `value` 1 |
| `half_initial_damage_only` | 1 | `onMiss[]` 1 |
| `half_maximum_rounded_up` | 1 | `cap` 1 |
| `half_spell_damage_if_any` | 1 | `damage` 1 |
| `halve` | 1 | `speed` 1 |
| `harmless_sensory_effect` | 1 | `sensory` 1 |
| `has_condition_immunity` | 1 | `predicates[]` 1 |
| `has_invisible_condition` | 1 | `effect` 1 |
| `heal_to_max_hp` | 1 | `effects[]` 1 |
| `held_melee_weapon` | 1 | `target` 1 |
| `held_weapon` | 1 | `attachment` 1 |
| `hidden_language_message` | 1 | `message` 1 |
| `hidden_merged_occupancy` | 1 | `occupancy` 1 |
| `hide_action_invisible_condition` | 1 | `prerequisite` 1 |
| `hit_target` | 1 | `target` 1 |
| `ignore_difficult_terrain` | 1 | `effects[]` 1 |
| `ignore_web_restrictions` | 1 | `grants[]` 1 |
| `initiative_swap` | 1 | `grants[]` 1 |
| `innate_dc` | 1 | `dc` 1 |
| `invoker_turn_boundary_in_illumination` | 1 | `triggers[]` 1 |
| `item_on_person` | 1 | `condition` 1 |
| `jack_of_all_trades_ability_check_bonus` | 1 | `grants[]` 1 |
| `jump_movement_replacement` | 1 | `effects[]` 1 |
| `kill_target` | 1 | `onMatch` 1 |
| `known_cantrips` | 1 | `cantripAccess` 1 |
| `known_forms_roster` | 1 | `newForm` 1 |
| `later_turn_after_trigger` | 1 | `availability` 1 |
| `levitate_target` | 1 | `onFail` 1 |
| `light_or_snuff_small_fire` | 1 | `firePlay` 1 |
| `light_property_extra_attack` | 1 | `trigger` 1 |
| `light_property_extra_attack_damage_roll` | 1 | `trigger` 1 |
| `listed_owned_skill_proficiencies_without_expertise` | 1 | `skills` 1 |
| `locate_kind` | 1 | `effects[]` 1 |
| `lock_object` | 1 | `effects[]` 1 |
| `magical_identity_mask` | 1 | `effects[]` 1 |
| `make_stable` | 1 | `effects[]` 1 |
| `make_weapon_attack` | 1 | `effects[]` 1 |
| `manipulate_object` | 1 | `effects[]` 1 |
| `mark_object_or_surface` | 1 | `magicMark` 1 |
| `marked_spell_extra_damage` | 1 | `damage` 1 |
| `martial_arts_die` | 1 | `dieSize` 1 |
| `martial_arts_die_plus_ability_modifier` | 1 | `amount` 1 |
| `max_leaps_from_slot_level` | 1 | `limits[]` 1 |
| `maximize_healing_received` | 1 | `effect` 1 |
| `maximize_hit_point_dice` | 1 | `effects[]` 1 |
| `melee_attack_roll_advantage_while_bloodied` | 1 | `effect` 1 |
| `melee_weapon_held_with_two_hands` | 1 | `attackWeapon` 1 |
| `mental` | 1 | `signals[]` 1 |
| `metamagic_options_per_spell_while_active` | 1 | `additions[]` 1 |
| `mixed_choices` | 1 | `class:multiclassProficiencies` 1 |
| `modify_ac_set_floor` | 1 | `effect` 1 |
| `modify_crit_range` | 1 | `grants[]` 1 |
| `modify_sense_range` | 1 | `grants[]` 1 |
| `modify_size_category` | 1 | `effects[]` 1 |
| `monk_martial_arts_die_plus_monk_level` | 1 | `amount` 1 |
| `move_away_from_source` | 1 | `turnBehavior` 1 |
| `move_object` | 1 | `effects[]` 1 |
| `move_toward_target` | 1 | `selfMovement` 1 |
| `movement` | 1 | `cost` 1 |
| `movement_trace_suppression` | 1 | `deltas[]` 1 |
| `multiple_heads` | 1 | `effect` 1 |
| `natural_weapons` | 1 | `effects[]` 1 |
| `negate_instant_death` | 1 | `effect` 1 |
| `negate_triggering_spell` | 1 | `onFail` 1 |
| `new_applications` | 1 | `outcomes[]` 1 |
| `new_saves_against_existing_effects` | 1 | `outcomes[]` 1 |
| `new_spell_slot_level_access` | 1 | `timing` 1 |
| `no_movement_this_turn` | 1 | `precondition` 1 |
| `normal` | 1 | `defaultDirection` 1 |
| `object_contact_damage` | 1 | `effect` 1, `effects[]` 1 |
| `object_immune_to_all_damage` | 1 | `effect` 1 |
| `object_location_sense` | 1 | `effects[]` 1 |
| `obscured_only_by_creature` | 1 | `allowedObscurement` 1 |
| `occupied_creature_space` | 1 | `moveThrough` 1 |
| `offer_ability_substitution_for_ability_checks` | 1 | `grants[]` 1 |
| `offer_ability_substitution_for_jump_distance` | 1 | `grants[]` 1 |
| `on_attached_creature` | 1 | `origin` 1 |
| `on_attached_damaged` | 1 | `trigger` 1 |
| `on_attached_spends_action` | 1 | `trigger` 1 |
| `on_attached_targeted` | 1 | `trigger` 1 |
| `on_attached_turn_end` | 1 | `trigger` 1 |
| `on_caster_deals_damage_to_attachment` | 1 | `trigger` 1 |
| `on_caster_moves_on_turn` | 1 | `trigger` 1 |
| `on_creature_attempts_magical_escape` | 1 | `trigger` 1 |
| `on_creature_ends_turn_within_distance_of_spatial_manifestation` | 1 | `trigger` 1 |
| `on_creature_exits_area` | 1 | `trigger` 1 |
| `on_creature_moves` | 1 | `trigger` 1 |
| `on_creature_moves_through_area` | 1 | `trigger` 1 |
| `on_creature_moves_within_area` | 1 | `trigger` 1 |
| `on_creature_starts_turn_within_area` | 1 | `trigger` 1 |
| `on_creature_starts_turn_within_distance_of_spatial_manifestation` | 1 | `trigger` 1 |
| `on_object_section_destroyed` | 1 | `trigger` 1 |
| `on_primary_target` | 1 | `origin` 1 |
| `on_spatial_manifestation_moves_within_distance_of_creature` | 1 | `trigger` 1 |
| `on_structure_collapses` | 1 | `trigger` 1 |
| `once_per_own_turn` | 1 | `limit` 1 |
| `once_per_round` | 1 | `usageLimit` 1 |
| `one_application_per_year` | 1 | `benefitLimit` 1 |
| `one_minute_rite` | 1 | `activationCost` 1 |
| `one_or_more_creature_type_choice` | 1 | `affectedCreatureTypes` 1 |
| `one_per_spell_unless_option_allows_stacking` | 1 | `spellUseLimit` 1 |
| `one_plus_spell_level` | 1 | `maxCreatures` 1 |
| `one_prestidigitation_effect_chosen_at_creation` | 1 | `storedEffect` 1 |
| `one_reaction_on_every_turn` | 1 | `effect` 1 |
| `one_visible_creature_within_range` | 1 | `target` 1 |
| `opportunity_attack` | 1 | `trigger` 1 |
| `opportunity_attack_reaction_per_head_beyond_first` | 1 | `effect` 1 |
| `option_description_repeatable_clause` | 1 | `repeatableWhen` 1 |
| `optional_damage_roll_on_failed_save` | 1 | `additions[]` 1 |
| `ordered_barrier_layers` | 1 | `effect` 1 |
| `origin_ability_modifier` | 1 | `amount` 1 |
| `override_attached_weapon_attack` | 1 | `effect` 1 |
| `own_use` | 1 | `spends` 1 |
| `pact_magic_spellcasting_creation` | 1 | `class:spellcasting` 1 |
| `pact_slots` | 1 | `pactSlotProjection` 1 |
| `paired_worn_items` | 1 | `m` 1 |
| `password_or_other_condition` | 1 | `nonTriggerExclusion` 1 |
| `per_option` | 1 | `selectionRepeatability` 1 |
| `per_target_hole` | 1 | `abilityFilter` 1 |
| `percent_if_different_plane` | 1 | `failureChance` 1 |
| `permit_attack_damage_ability_modifier` | 1 | `effect` 1 |
| `phantasm_damage` | 1 | `authoredConditionalMechanics[]` 1 |
| `physical_contact` | 1 | `events[]` 1 |
| `planar_entity_answers` | 1 | `onSuccess` 1 |
| `planned_course_of_action` | 1 | `subject` 1 |
| `plant_enrichment` | 1 | `effects[]` 1 |
| `point_or_object_within_range` | 1 | `origin` 1 |
| `point_pool` | 1 | `resource` 1 |
| `prepared_from_spellbook` | 1 | `preparedAccess` 1 |
| `prestidigitation_cast` | 1 | `trigger` 1 |
| `prevent_creature_passage` | 1 | `effect` 1 |
| `prevent_hit_point_regain` | 1 | `onHit[]` 1 |
| `prevent_magical_ranged_attacks` | 1 | `passiveEffects[]` 1 |
| `prevent_ranged_weapon_attacks` | 1 | `effects[]` 1 |
| `prevent_reactions` | 1 | `onHit[]` 1 |
| `pull_object_away` | 1 | `effects[]` 1 |
| `push` | 1 | `forcedMovement` 1 |
| `push_away` | 1 | `onFail` 1 |
| `push_creature` | 1 | `effect` 1 |
| `push_unsecured_objects` | 1 | `effects[]` 1 |
| `qualified` | 1 | `vulnerabilities` 1 |
| `rage_damage_bonus` | 1 | `dice` 1 |
| `random_table` | 1 | `effect` 1 |
| `reanimate_creature_killed_by_spell` | 1 | `deathAftermath[]` 1 |
| `receive_wound` | 1 | `onFail` 1 |
| `recharge_after_rest` | 1 | `limit` 1 |
| `recognize_hazardous_terrain` | 1 | `onSuccess` 1 |
| `reduce` | 1 | `change` 1 |
| `reduce_area_height` | 1 | `effect` 1 |
| `reduced_to_0_hp_not_killed_outright` | 1 | `trigger` 1 |
| `release_object_access` | 1 | `effects[]` 1 |
| `relevant_effect_protection` | 1 | `protections[]` 1 |
| `remain_within_spell_range_for_entire_casting` | 1 | `castingRequirement` 1 |
| `remove_equipment_requirement` | 1 | `grants[]` 1 |
| `remove_exhaustion` | 1 | `effects[]` 1 |
| `repair_object_break_or_tear` | 1 | `effect` 1 |
| `repeat` | 1 | `continue` 1 |
| `repeat_save_for_condition` | 1 | `effects[]` 1 |
| `replace_all_movement_methods` | 1 | `movement` 1 |
| `replace_damage_die` | 1 | `grants[]` 1 |
| `replace_destroyed_object_section_with_area` | 1 | `effect` 1 |
| `replace_lineage_cantrip` | 1 | `cantripReplacement` 1 |
| `replace_miss_with_hit` | 1 | `effect` 1 |
| `reroll_triggering_d20` | 1 | `reroll` 1 |
| `reroll_weapon_damage_dice` | 1 | `effect` 1 |
| `resource_spent` | 1 | `amount` 1 |
| `resource_spent_linear` | 1 | `amount` 1 |
| `restore_hit_points` | 1 | `healing` 1 |
| `retaliatory_damage` | 1 | `effect` 1 |
| `reveal_save_outcome_to_caster` | 1 | `effects[]` 1, `onSuccess` 1 |
| `reversed` | 1 | `reversedDirection` 1 |
| `revert_shape_shift_to_true_form` | 1 | `effects[]` 1 |
| `roll_advantage` | 1 | `abilityCheck` 1, `initiative` 1 |
| `roll_initiative` | 1 | `when` 1 |
| `roll_turn_behavior` | 1 | `effects[]` 1 |
| `rolled_time` | 1 | `duration` 1 |
| `round_extended` | 1 | `lifecycle` 1 |
| `same_as_species_lineage` | 1 | `spellcastingAbility` 1 |
| `same_invoker_recasts_spell` | 1 | `triggers[]` 1 |
| `same_type_dealt_by_attack` | 1 | `damageType` 1 |
| `saving_throw_bonus` | 1 | `memberGrants[]` 1 |
| `saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss` | 1 | `effect` 1 |
| `see_invisible_and_ethereal` | 1 | `effects[]` 1 |
| `self_only` | 1 | `targetRestriction` 1 |
| `self_or_visible_creature_falls` | 1 | `trigger` 1 |
| `send_to_home_plane_if_not_already_there` | 1 | `onFailure` 1 |
| `set_size_category` | 1 | `effects[]` 1 |
| `set_to_zero` | 1 | `speed` 1 |
| `shape_stone` | 1 | `effects[]` 1 |
| `share_damage_to_caster` | 1 | `effect` 1 |
| `single_creature_target` | 1 | `targetShape[]` 1 |
| `somatic_spell_failure_chance` | 1 | `effects[]` 1 |
| `source_used_again` | 1 | `revertTriggers[]` 1 |
| `specific_abilities` | 1 | `abilityScope` 1 |
| `specific_goal_event_or_activity` | 1 | `subject` 1 |
| `speed_delta` | 1 | `effect` 1 |
| `spell_cast_again_on_connected_creature` | 1 | `earlyEnd[]` 1 |
| `spell_created_held_object` | 1 | `effects[]` 1 |
| `spell_created_held_object_active` | 1 | `predicate` 1 |
| `spell_effect_mist_cloud` | 1 | `newForm` 1 |
| `spell_glyph` | 1 | `spellGlyph` 1 |
| `spell_has_dealt_total_damage` | 1 | `earlyEnd[]` 1 |
| `spell_or_other_magical_effect` | 1 | `saveSourceFilter` 1 |
| `spell_outcome` | 1 | `triggers[]` 1 |
| `spell_recipient_rest_lockout` | 1 | `effects[]` 1 |
| `spell_school` | 1 | `spellFilter` 1 |
| `spellbook` | 1 | `spellbookAccess` 1 |
| `sphere_cluster` | 1 | `shape` 1 |
| `spoken_message` | 1 | `signals[]` 1 |
| `start_of_attacker_next_turn` | 1 | `expiresOn` 1 |
| `start_of_next_turn` | 1 | `resetCadence` 1 |
| `start_turn` | 1 | `trigger` 1 |
| `stone_merge_expulsion` | 1 | `expulsion` 1 |
| `stone_object` | 1 | `object` 1 |
| `stone_object_or_surface` | 1 | `target` 1 |
| `stone_surface` | 1 | `surface` 1 |
| `substitute_ability_for_rolls` | 1 | `grants[]` 1 |
| `suppress_arcane_lock` | 1 | `effects[]` 1 |
| `suppress_attack_end_of_invisible_condition` | 1 | `effect` 1 |
| `suppress_condition_self_end` | 1 | `effects[]` 1 |
| `suppress_incoming_critical_hit` | 1 | `grants[]` 1 |
| `suppress_magic_items` | 1 | `effect` 1 |
| `suppress_movement_trace` | 1 | `effect` 1 |
| `suppress_ongoing_magic_effects` | 1 | `effect` 1 |
| `suppress_roll_disadvantage` | 1 | `grants[]` 1 |
| `suppress_shape_shifting_while_in_area` | 1 | `effects[]` 1 |
| `surface` | 1 | `surface` 1 |
| `suspend_in_area` | 1 | `effects[]` 1 |
| `suspend_target` | 1 | `effects[]` 1 |
| `table_witnessed_attachment_within_spell_range` | 1 | `predicate` 1 |
| `table_witnessed_cast_location` | 1 | `castLocation` 1 |
| `table_witnessed_covered_area_on_inscribed_anchor` | 1 | `placement` 1 |
| `table_witnessed_drop_capability` | 1 | `dropCapabilityWitness` 1 |
| `table_witnessed_drop_result` | 1 | `dropResultWitness` 1 |
| `table_witnessed_holding_or_wearing_spell_object` | 1 | `appliesIf` 1 |
| `table_witnessed_physical_contact_with_spell_object` | 1 | `contact` 1 |
| `table_witnessed_trigger_occurrence` | 1 | `triggerOccurrence` 1 |
| `target_completes_suggested_activity` | 1 | `earlyEnd[]` 1 |
| `target_creature_type` | 1 | `when` 1 |
| `target_dons_armor` | 1 | `earlyEnd[]` 1 |
| `target_each_turn_end` | 1 | `repeatsSaveAt` 1 |
| `target_finishes_long_rest` | 1 | `savesAt` 1 |
| `target_in_phantasm_area_or_within_feet_of_phantasm` | 1 | `eligibility` 1 |
| `target_is_bloodied` | 1 | `when` 1 |
| `target_is_grappled_by_source` | 1 | `when` 1 |
| `target_uses_or_turn_start` | 1 | `expiresOn` 1 |
| `targeted_by_named_spell` | 1 | `triggers[]` 1 |
| `threshold_tiers_exploding_max_die` | 1 | `amount` 1 |
| `tool_category_choice` | 1 | `background:toolProficiency` 1 |
| `touched_creature` | 1 | `target` 1 |
| `touched_rope` | 1 | `anchor` 1 |
| `trancelike_meditation` | 1 | `longRest` 1 |
| `transfer_weapon_bonus_to_ac` | 1 | `grants[]` 1 |
| `truthfulness_constraint` | 1 | `effects[]` 1 |
| `turn_boundary` | 1 | `lifecycle` 1 |
| `typically_found_or_sold` | 1 | `weapon_template:ammunitionQuantity` 1 |
| `unable_to_see_area_when_spell_cast` | 1 | `eligibility` 1 |
| `unarmed_or_monk_weapons_only` | 1 | `predicates[]` 1 |
| `unique` | 1 | `selectionRepeatability` 1 |
| `unoccupied_space_within_feet_of_caster` | 1 | `placement` 1 |
| `visible_creature_within_feet` | 1 | `target` 1 |
| `visible_creatures_within_range` | 1 | `targetSelection` 1 |
| `visible_point_on_ground_within_spell_range` | 1 | `origin` 1 |
| `visible_space` | 1 | `destination` 1 |
| `visible_target_within_feet` | 1 | `targetRestriction` 1 |
| `visible_unoccupied_space` | 1 | `destination` 1 |
| `visible_unoccupied_space_within_feet_of_origin_space` | 1 | `placement` 1 |
| `visible_within_5_feet` | 1 | `melee` 1 |
| `visible_within_60_feet_without_total_cover` | 1 | `ranged` 1 |
| `warded_cylinder_occurrence` | 1 | `occurrence` 1 |
| `waste_triggering_spell_or_effect` | 1 | `effects[]` 1 |
| `weapon_attack_dc` | 1 | `dc` 1 |
| `weapon_damage_type` | 1 | `damageType` 1 |
| `weapon_with_light_property` | 1 | `attackWeapon` 1 |
| `wearing_armor` | 1 | `condition` 1 |
| `wisdom_perception_check` | 1 | `notice` 1 |
| `wisdom_perception_check_disadvantage` | 1 | `hearing` 1 |
| `within_feet` | 1 | `range` 1 |
| `wizard_spellcasting_creation` | 1 | `class:spellcasting` 1 |
