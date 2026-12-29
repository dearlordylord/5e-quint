{ armorTraining = { categories = [ "light", "shield" ], kind = "trained" }
, className = "druid"

, featureGrants =
  [ { level = 1, unitId = "druid_druidic" }
  , { level = 1, unitId = "druid_primal_order" }
  , { level = 2, unitId = "druid_wild_shape" }
  , { level = 2, unitId = "druid_wild_companion" }
  , { level = 4, unitId = "druid_ability_score_improvement_l4" }
  , { level = 5, unitId = "druid_wild_resurgence" }
  , { level = 7, unitId = "druid_elemental_fury" }
  , { level = 8, unitId = "druid_ability_score_improvement_l4" }
  ]
, hitPointDie = 8
, id = "class_druid"
, kind = "class"
, multiclassProficiencies =
  { kind = "fixed"
  , proficiencies =
    [ { category = "light", kind = "armor_category" }
    , { category = "shield", kind = "armor_category" }
    ]
  }
, name = "Druid"
, primaryAbilities = { abilities = [ "wis" ], kind = "all_of" }
, provenance =
  { kind = "srd-5.2.1"
  , section = "classes.md:3013-3052; classes.md#Becoming a Druid …; classes.md#Druid Class Features; classes.md#Druid Subclass: Circle of the Land; classes.md#Druid Spell List"
  }
, savingThrowProficiencies = [ "int", "wis" ]
, skillProficiencyChoice =
  { choose = 2
  , options =
    [ "animal_handling"
    , "arcana"
    , "insight"
    , "medicine"
    , "nature"
    , "perception"
    , "religion"
    , "survival"
    ]
  }
, spellcasting =
  { cantripAccess =
    { changeOn = { count = 1, kind = "class_level" }
    , choose = 2
    , kind = "known_cantrips_from_class_spell_list"
    , spellIds =
      [ "druidcraft"
      , "elementalism"
      , "guidance"
      , "mending"
      , "message"
      , "poison_spray"
      , "produce_flame"
      , "resistance"
      , "shillelagh"
      , "spare_the_dying"
      , "starry_wisp"
      ]
    }
  , featureLevel = 1
  , kind = "list_prepared_spellcasting_progression_creation"
  , preparedAccess =
    { changeOn = { kind = "long_rest", replacementCount = "any" }
    , choose = 4
    , kind = "prepared_from_class_spell_list"
    , spells =
      [ { spellId = "animal_friendship", spellLevel = 1 }
      , { spellId = "charm_person", spellLevel = 1 }
      , { spellId = "create_or_destroy_water", spellLevel = 1 }
      , { spellId = "cure_wounds", spellLevel = 1 }
      , { spellId = "detect_magic", spellLevel = 1 }
      , { spellId = "detect_poison_and_disease", spellLevel = 1 }
      , { spellId = "entangle", spellLevel = 1 }
      , { spellId = "faerie_fire", spellLevel = 1 }
      , { spellId = "fog_cloud", spellLevel = 1 }
      , { spellId = "goodberry", spellLevel = 1 }
      , { spellId = "healing_word", spellLevel = 1 }
      , { spellId = "ice_knife", spellLevel = 1 }
      , { spellId = "jump", spellLevel = 1 }
      , { spellId = "longstrider", spellLevel = 1 }
      , { spellId = "protection_from_evil_and_good", spellLevel = 1 }
      , { spellId = "purify_food_and_drink", spellLevel = 1 }
      , { spellId = "speak_with_animals", spellLevel = 1 }
      , { spellId = "thunderwave", spellLevel = 1 }
      , { spellId = "aid", spellLevel = 2 }
      , { spellId = "animal_messenger", spellLevel = 2 }
      , { spellId = "augury", spellLevel = 2 }
      , { spellId = "barkskin", spellLevel = 2 }
      , { spellId = "continual_flame", spellLevel = 2 }
      , { spellId = "darkvision", spellLevel = 2 }
      , { spellId = "enhance_ability", spellLevel = 2 }
      , { spellId = "enlarge_reduce", spellLevel = 2 }
      , { spellId = "find_traps", spellLevel = 2 }
      , { spellId = "flame_blade", spellLevel = 2 }
      , { spellId = "flaming_sphere", spellLevel = 2 }
      , { spellId = "gust_of_wind", spellLevel = 2 }
      , { spellId = "heat_metal", spellLevel = 2 }
      , { spellId = "hold_person", spellLevel = 2 }
      , { spellId = "lesser_restoration", spellLevel = 2 }
      , { spellId = "locate_animals_or_plants", spellLevel = 2 }
      , { spellId = "locate_object", spellLevel = 2 }
      , { spellId = "moonbeam", spellLevel = 2 }
      , { spellId = "pass_without_trace", spellLevel = 2 }
      , { spellId = "protection_from_poison", spellLevel = 2 }
      , { spellId = "spike_growth", spellLevel = 2 }
      , { spellId = "call_lightning", spellLevel = 3 }
      , { spellId = "conjure_animals", spellLevel = 3 }
      , { spellId = "daylight", spellLevel = 3 }
      , { spellId = "dispel_magic", spellLevel = 3 }
      , { spellId = "meld_into_stone", spellLevel = 3 }
      , { spellId = "plant_growth", spellLevel = 3 }
      , { spellId = "protection_from_energy", spellLevel = 3 }
      , { spellId = "revivify", spellLevel = 3 }
      , { spellId = "sleet_storm", spellLevel = 3 }
      , { spellId = "speak_with_plants", spellLevel = 3 }
      , { spellId = "water_breathing", spellLevel = 3 }
      , { spellId = "water_walk", spellLevel = 3 }
      , { spellId = "wind_wall", spellLevel = 3 }
      , { spellId = "blight", spellLevel = 4 }
      , { spellId = "charm_monster", spellLevel = 4 }
      , { spellId = "confusion", spellLevel = 4 }
      , { spellId = "conjure_minor_elementals", spellLevel = 4 }
      , { spellId = "conjure_woodland_beings", spellLevel = 4 }
      , { spellId = "control_water", spellLevel = 4 }
      , { spellId = "divination", spellLevel = 4 }
      , { spellId = "dominate_beast", spellLevel = 4 }
      , { spellId = "fire_shield", spellLevel = 4 }
      , { spellId = "freedom_of_movement", spellLevel = 4 }
      , { spellId = "giant_insect", spellLevel = 4 }
      , { spellId = "ice_storm", spellLevel = 4 }
      , { spellId = "locate_creature", spellLevel = 4 }
      , { spellId = "polymorph", spellLevel = 4 }
      , { spellId = "stone_shape", spellLevel = 4 }
      , { spellId = "stoneskin", spellLevel = 4 }
      , { spellId = "wall_of_fire", spellLevel = 4 }
      , { spellId = "antilife_shell", spellLevel = 5 }
      , { spellId = "awaken", spellLevel = 5 }
      , { spellId = "commune_with_nature", spellLevel = 5 }
      , { spellId = "cone_of_cold", spellLevel = 5 }
      , { spellId = "conjure_elemental", spellLevel = 5 }
      , { spellId = "contagion", spellLevel = 5 }
      , { spellId = "geas", spellLevel = 5 }
      , { spellId = "greater_restoration", spellLevel = 5 }
      , { spellId = "insect_plague", spellLevel = 5 }
      , { spellId = "mass_cure_wounds", spellLevel = 5 }
      , { spellId = "planar_binding", spellLevel = 5 }
      , { spellId = "reincarnate", spellLevel = 5 }
      , { spellId = "scrying", spellLevel = 5 }
      , { spellId = "tree_stride", spellLevel = 5 }
      , { spellId = "wall_of_stone", spellLevel = 5 }
      ]
    }
  , spellSlotProjection =
    { kind = "leveled_spell_slots"
    , resetCadence.kind = "long_rest"
    , slots = [ { count = 2, spellLevel = 1 } ]
    }
  , spellcastingAbility = "wis"
  , spellcastingFocus = "druidic_focus"
  , spellcastingProgression =
    [ { atLevel = 1
      , cantripCount = 2
      , preparedSpellCount = 4
      , spellSlots = [ { count = 2, spellLevel = 1 } ]
      }
    , { atLevel = 2
      , cantripCount = 2
      , preparedSpellCount = 5
      , spellSlots = [ { count = 3, spellLevel = 1 } ]
      }
    , { atLevel = 3
      , cantripCount = 2
      , preparedSpellCount = 6
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 2, spellLevel = 2 } ]
      }
    , { atLevel = 4
      , cantripCount = 3
      , preparedSpellCount = 7
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 3, spellLevel = 2 } ]
      }
    , { atLevel = 5
      , cantripCount = 3
      , preparedSpellCount = 9
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 2, spellLevel = 3 }
        ]
      }
    , { atLevel = 6
      , cantripCount = 3
      , preparedSpellCount = 10
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        ]
      }
    , { atLevel = 7
      , cantripCount = 3
      , preparedSpellCount = 11
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 1, spellLevel = 4 }
        ]
      }
    , { atLevel = 8
      , cantripCount = 3
      , preparedSpellCount = 12
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 2, spellLevel = 4 }
        ]
      }
    , { atLevel = 9
      , cantripCount = 3
      , preparedSpellCount = 14
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 3, spellLevel = 4 }
        , { count = 1, spellLevel = 5 }
        ]
      }
    , { atLevel = 10
      , cantripCount = 4
      , preparedSpellCount = 15
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 3, spellLevel = 4 }
        , { count = 2, spellLevel = 5 }
        ]
      }
    ]
  }
, startingEquipment =
  [ { coinsGp = 9
    , id = "option_a"
    , items = Some
      [ { itemName = Some "Leather Armor", kind = "draft_owned_item", unitId = None Text, authoredItemId = None Text, spellcastingFocusKind = None Text }
      , { itemName = Some "Shield", kind = "draft_owned_item", unitId = None Text, authoredItemId = None Text, spellcastingFocusKind = None Text }
      , { itemName = None Text, kind = "unit_ref", unitId = Some "weapon_sickle", authoredItemId = None Text, spellcastingFocusKind = None Text }
      , { itemName = None Text, kind = "unit_ref_with_spellcasting_focus", unitId = Some "weapon_quarterstaff", authoredItemId = Some "Druidic Focus (Quarterstaff)", spellcastingFocusKind = Some "druidic" }
      , { itemName = Some "Explorer's Pack", kind = "draft_owned_item", unitId = None Text, authoredItemId = None Text, spellcastingFocusKind = None Text }
      , { itemName = Some "Herbalism Kit", kind = "draft_owned_item", unitId = None Text, authoredItemId = None Text, spellcastingFocusKind = None Text }
      ]
    , kind = "item_bundle"
    }
  , { coinsGp = 50
    , id = "option_b"
    , items = None (List { itemName : Optional Text, kind : Text, unitId : Optional Text, authoredItemId : Optional Text, spellcastingFocusKind : Optional Text })
    , kind = "coin_grant"
    }
  ]
, subclassChoices =
  [ { level = 3, options = [ "subclass_druid_circle_of_the_land" ] } ]
, toolProficiencies =
  { kind = "fixed"
  , proficiencies = [ { kind = "tool", toolId = "herbalism_kit" } ]
  }
, weaponProficiencies = [ { category = "simple", kind = "weapon_category" } ]
}
