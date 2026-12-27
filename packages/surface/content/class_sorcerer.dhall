{ armorTraining.kind = "none"
, className = "sorcerer"

, featureGrants =
  [ { level = 1, unitId = "sorcerer_innate_sorcery" }
  , { level = 2, unitId = "sorcerer_font_of_magic" }
  , { level = 2, unitId = "sorcerer_metamagic" }
  , { level = 4, unitId = "sorcerer_ability_score_improvement_l4" }
  , { level = 5, unitId = "sorcerer_sorcerous_restoration" }
  , { level = 7, unitId = "sorcerer_sorcery_incarnate" }
  , { level = 8, unitId = "sorcerer_ability_score_improvement_l4" }
  ]
, hitPointDie = 6
, id = "class_sorcerer"
, kind = "class"
, multiclassProficiencies.kind = "none"
, name = "Sorcerer"
, primaryAbilities = { abilities = [ "cha" ], kind = "all_of" }
, provenance =
  { kind = "srd-5.2.1"
  , section = "classes.md:7171-7206; classes.md#Becoming a Sorcerer …; classes.md#Sorcerer Class Features; classes.md#Sorcerer Subclass: Draconic Sorcery; classes.md#Sorcerer Spell List; spells.md#Phantasmal Force"
  }
, savingThrowProficiencies = [ "con", "cha" ]
, skillProficiencyChoice =
  { choose = 2
  , options =
    [ "arcana"
    , "deception"
    , "insight"
    , "intimidation"
    , "persuasion"
    , "religion"
    ]
  }
, spellcasting =
  { cantripAccess =
    { changeOn = { count = 1, kind = "class_level" }
    , choose = 4
    , kind = "known_cantrips_from_class_spell_list"
    , spellIds =
      [ "acid_splash"
      , "chill_touch"
      , "dancing_lights"
      , "elementalism"
      , "fire_bolt"
      , "light"
      , "mage_hand"
      , "mending"
      , "message"
      , "minor_illusion"
      , "poison_spray"
      , "prestidigitation"
      , "ray_of_frost"
      , "shocking_grasp"
      , "sorcerous_burst"
      , "true_strike"
      ]
    }
  , featureLevel = 1
  , kind = "list_prepared_spellcasting_progression_creation"
  , preparedAccess =
    { changeOn = { kind = "class_level", replacementCount = 1 }
    , choose = 2
    , kind = "prepared_from_class_spell_list"
    , spells =
      [ { spellId = "burning_hands", spellLevel = 1 }
      , { spellId = "charm_person", spellLevel = 1 }
      , { spellId = "chromatic_orb", spellLevel = 1 }
      , { spellId = "color_spray", spellLevel = 1 }
      , { spellId = "comprehend_languages", spellLevel = 1 }
      , { spellId = "detect_magic", spellLevel = 1 }
      , { spellId = "disguise_self", spellLevel = 1 }
      , { spellId = "expeditious_retreat", spellLevel = 1 }
      , { spellId = "false_life", spellLevel = 1 }
      , { spellId = "feather_fall", spellLevel = 1 }
      , { spellId = "fog_cloud", spellLevel = 1 }
      , { spellId = "grease", spellLevel = 1 }
      , { spellId = "ice_knife", spellLevel = 1 }
      , { spellId = "jump", spellLevel = 1 }
      , { spellId = "mage_armor", spellLevel = 1 }
      , { spellId = "magic_missile", spellLevel = 1 }
      , { spellId = "ray_of_sickness", spellLevel = 1 }
      , { spellId = "shield", spellLevel = 1 }
      , { spellId = "silent_image", spellLevel = 1 }
      , { spellId = "sleep", spellLevel = 1 }
      , { spellId = "thunderwave", spellLevel = 1 }
      , { spellId = "alter_self", spellLevel = 2 }
      , { spellId = "blindness_deafness", spellLevel = 2 }
      , { spellId = "blur", spellLevel = 2 }
      , { spellId = "darkness", spellLevel = 2 }
      , { spellId = "darkvision", spellLevel = 2 }
      , { spellId = "detect_thoughts", spellLevel = 2 }
      , { spellId = "dragons_breath", spellLevel = 2 }
      , { spellId = "enhance_ability", spellLevel = 2 }
      , { spellId = "enlarge_reduce", spellLevel = 2 }
      , { spellId = "flame_blade", spellLevel = 2 }
      , { spellId = "flaming_sphere", spellLevel = 2 }
      , { spellId = "gust_of_wind", spellLevel = 2 }
      , { spellId = "hold_person", spellLevel = 2 }
      , { spellId = "invisibility", spellLevel = 2 }
      , { spellId = "knock", spellLevel = 2 }
      , { spellId = "levitate", spellLevel = 2 }
      , { spellId = "magic_weapon", spellLevel = 2 }
      , { spellId = "mirror_image", spellLevel = 2 }
      , { spellId = "misty_step", spellLevel = 2 }
      , { spellId = "phantasmal_force", spellLevel = 2 }
      , { spellId = "scorching_ray", spellLevel = 2 }
      , { spellId = "see_invisibility", spellLevel = 2 }
      , { spellId = "shatter", spellLevel = 2 }
      , { spellId = "spider_climb", spellLevel = 2 }
      , { spellId = "suggestion", spellLevel = 2 }
      , { spellId = "web", spellLevel = 2 }
      , { spellId = "blink", spellLevel = 3 }
      , { spellId = "clairvoyance", spellLevel = 3 }
      , { spellId = "counterspell", spellLevel = 3 }
      , { spellId = "daylight", spellLevel = 3 }
      , { spellId = "dispel_magic", spellLevel = 3 }
      , { spellId = "fear", spellLevel = 3 }
      , { spellId = "fireball", spellLevel = 3 }
      , { spellId = "fly", spellLevel = 3 }
      , { spellId = "gaseous_form", spellLevel = 3 }
      , { spellId = "haste", spellLevel = 3 }
      , { spellId = "hypnotic_pattern", spellLevel = 3 }
      , { spellId = "lightning_bolt", spellLevel = 3 }
      , { spellId = "major_image", spellLevel = 3 }
      , { spellId = "protection_from_energy", spellLevel = 3 }
      , { spellId = "sleet_storm", spellLevel = 3 }
      , { spellId = "slow", spellLevel = 3 }
      , { spellId = "stinking_cloud", spellLevel = 3 }
      , { spellId = "tongues", spellLevel = 3 }
      , { spellId = "vampiric_touch", spellLevel = 3 }
      , { spellId = "water_breathing", spellLevel = 3 }
      , { spellId = "water_walk", spellLevel = 3 }
      , { spellId = "banishment", spellLevel = 4 }
      , { spellId = "blight", spellLevel = 4 }
      , { spellId = "charm_monster", spellLevel = 4 }
      , { spellId = "confusion", spellLevel = 4 }
      , { spellId = "dimension_door", spellLevel = 4 }
      , { spellId = "dominate_beast", spellLevel = 4 }
      , { spellId = "fire_shield", spellLevel = 4 }
      , { spellId = "greater_invisibility", spellLevel = 4 }
      , { spellId = "ice_storm", spellLevel = 4 }
      , { spellId = "polymorph", spellLevel = 4 }
      , { spellId = "stoneskin", spellLevel = 4 }
      , { spellId = "vitriolic_sphere", spellLevel = 4 }
      , { spellId = "wall_of_fire", spellLevel = 4 }
      , { spellId = "animate_objects", spellLevel = 5 }
      , { spellId = "arcane_hand", spellLevel = 5 }
      , { spellId = "cloudkill", spellLevel = 5 }
      , { spellId = "cone_of_cold", spellLevel = 5 }
      , { spellId = "creation", spellLevel = 5 }
      , { spellId = "dominate_person", spellLevel = 5 }
      , { spellId = "hold_monster", spellLevel = 5 }
      , { spellId = "insect_plague", spellLevel = 5 }
      , { spellId = "seeming", spellLevel = 5 }
      , { spellId = "telekinesis", spellLevel = 5 }
      , { spellId = "teleportation_circle", spellLevel = 5 }
      , { spellId = "wall_of_stone", spellLevel = 5 }
      ]
    }
  , spellSlotProjection =
    { kind = "leveled_spell_slots"
    , resetCadence.kind = "long_rest"
    , slots = [ { count = 2, spellLevel = 1 } ]
    }
  , spellcastingAbility = "cha"
  , spellcastingFocus = "arcane_focus"
  , spellcastingProgression =
    [ { atLevel = 1
      , cantripCount = 4
      , preparedSpellCount = 2
      , spellSlots = [ { count = 2, spellLevel = 1 } ]
      }
    , { atLevel = 2
      , cantripCount = 4
      , preparedSpellCount = 4
      , spellSlots = [ { count = 3, spellLevel = 1 } ]
      }
    , { atLevel = 3
      , cantripCount = 4
      , preparedSpellCount = 6
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 2, spellLevel = 2 } ]
      }
    , { atLevel = 4
      , cantripCount = 5
      , preparedSpellCount = 7
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 3, spellLevel = 2 } ]
      }
    , { atLevel = 5
      , cantripCount = 5
      , preparedSpellCount = 9
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 2, spellLevel = 3 }
        ]
      }
    , { atLevel = 6
      , cantripCount = 5
      , preparedSpellCount = 10
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        ]
      }
    , { atLevel = 7
      , cantripCount = 5
      , preparedSpellCount = 11
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 1, spellLevel = 4 }
        ]
      }
    , { atLevel = 8
      , cantripCount = 5
      , preparedSpellCount = 12
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 2, spellLevel = 4 }
        ]
      }
    , { atLevel = 9
      , cantripCount = 5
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
      , cantripCount = 6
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
  [ { coinsGp = 28
    , id = "option_a"
    , items = Some
      [ { itemName = None Text, kind = "unit_ref", quantity = None Natural, unitId = Some "weapon_spear" }
      , { itemName = None Text, kind = "unit_ref", quantity = Some 2, unitId = Some "weapon_dagger" }
      , { itemName = Some "Arcane Focus (crystal)", kind = "draft_owned_item", quantity = None Natural, unitId = None Text }
      , { itemName = Some "Dungeoneer's Pack", kind = "draft_owned_item", quantity = None Natural, unitId = None Text }
      ]
    , kind = "item_bundle"
    }
  , { coinsGp = 50
    , id = "option_b"
    , items =
        None
          (List { itemName : Optional Text, kind : Text, quantity : Optional Natural, unitId : Optional Text })
    , kind = "coin_grant"
    }
  ]
, subclassChoices =
  [ { level = 3, options = [ "subclass_sorcerer_draconic_sorcery" ] } ]
, toolProficiencies.kind = "none"
, weaponProficiencies = [ { category = "simple", kind = "weapon_category" } ]
}
