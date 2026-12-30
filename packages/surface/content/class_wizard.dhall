{ armorTraining.kind = "none"
, className = "wizard"

, featureGrants =
  [ { level = 1, unitId = "wizard_ritual_adept" }
  , { level = 1, unitId = "wizard_arcane_recovery" }
  , { level = 2, unitId = "wizard_scholar" }
  , { level = 4, unitId = "wizard_ability_score_improvement_l4" }
  , { level = 5, unitId = "wizard_memorize_spell" }
  , { level = 8, unitId = "wizard_ability_score_improvement_l4" }
  ]
, hitPointDie = 6
, id = "class_wizard"
, kind = "class"
, multiclassProficiencies.kind = "none"
, name = "Wizard"
, primaryAbilities = { abilities = [ "int" ], kind = "all_of" }
, provenance =
  { kind = "srd-5.2.1"
  , section = "classes.md:9798-9833; classes.md#Becoming a Wizard …; classes.md#Wizard Class Features; classes.md#Wizard Subclass: Evoker; classes.md#Wizard Spell List; spells.md#Phantasmal Force"
  }
, savingThrowProficiencies = [ "int", "wis" ]
, skillProficiencyChoice =
  { choose = 2
  , options =
    [ "arcana"
    , "history"
    , "insight"
    , "investigation"
    , "medicine"
    , "nature"
    , "religion"
    ]
  }
, spellcasting =
  { cantripAccess =
    { changeOn = { count = 1, kind = "long_rest" }
    , choose = 3
    , kind = "known_cantrips"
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
      , "true_strike"
      ]
    }
  , featureLevel = 1
  , kind = "wizard_spellcasting_creation"
  , preparedAccess =
    { changeOn.kind = "long_rest"
    , choose = 4
    , kind = "prepared_from_spellbook"
    , spellIds =
      [ "alarm"
      , "burning_hands"
      , "charm_person"
      , "chromatic_orb"
      , "color_spray"
      , "comprehend_languages"
      , "detect_magic"
      , "disguise_self"
      , "expeditious_retreat"
      , "false_life"
      , "feather_fall"
      , "find_familiar"
      , "floating_disk"
      , "fog_cloud"
      , "grease"
      , "hideous_laughter"
      , "ice_knife"
      , "identify"
      , "illusory_script"
      , "jump"
      , "longstrider"
      , "mage_armor"
      , "magic_missile"
      , "protection_from_evil_and_good"
      , "ray_of_sickness"
      , "shield"
      , "silent_image"
      , "sleep"
      , "thunderwave"
      , "unseen_servant"
      , "acid_arrow"
      , "alter_self"
      , "arcane_lock"
      , "arcanists_magic_aura"
      , "augury"
      , "blindness_deafness"
      , "blur"
      , "continual_flame"
      , "darkness"
      , "darkvision"
      , "detect_thoughts"
      , "dragons_breath"
      , "enhance_ability"
      , "enlarge_reduce"
      , "flaming_sphere"
      , "gentle_repose"
      , "gust_of_wind"
      , "hold_person"
      , "invisibility"
      , "knock"
      , "levitate"
      , "locate_object"
      , "magic_mouth"
      , "magic_weapon"
      , "mind_spike"
      , "mirror_image"
      , "misty_step"
      , "phantasmal_force"
      , "ray_of_enfeeblement"
      , "rope_trick"
      , "scorching_ray"
      , "see_invisibility"
      , "shatter"
      , "spider_climb"
      , "suggestion"
      , "web"
      , "animate_dead"
      , "bestow_curse"
      , "blink"
      , "clairvoyance"
      , "counterspell"
      , "dispel_magic"
      , "fear"
      , "fireball"
      , "fly"
      , "gaseous_form"
      , "glyph_of_warding"
      , "haste"
      , "hypnotic_pattern"
      , "lightning_bolt"
      , "magic_circle"
      , "major_image"
      , "nondetection"
      , "phantom_steed"
      , "protection_from_energy"
      , "remove_curse"
      , "sending"
      , "sleet_storm"
      , "slow"
      , "speak_with_dead"
      , "stinking_cloud"
      , "tiny_hut"
      , "tongues"
      , "vampiric_touch"
      , "water_breathing"
      , "arcane_eye"
      , "banishment"
      , "black_tentacles"
      , "blight"
      , "charm_monster"
      , "confusion"
      , "conjure_minor_elementals"
      , "control_water"
      , "dimension_door"
      , "divination"
      , "fabricate"
      , "faithful_hound"
      , "fire_shield"
      , "greater_invisibility"
      , "ice_storm"
      , "locate_creature"
      , "phantasmal_killer"
      , "polymorph"
      , "resilient_sphere"
      , "stone_shape"
      , "stoneskin"
      , "vitriolic_sphere"
      , "wall_of_fire"
      , "animate_objects"
      , "arcane_hand"
      , "cloudkill"
      , "cone_of_cold"
      , "conjure_elemental"
      , "contact_other_plane"
      , "creation"
      , "dominate_person"
      , "dream"
      , "geas"
      , "hold_monster"
      , "legend_lore"
      , "mislead"
      , "modify_memory"
      , "passwall"
      , "planar_binding"
      , "scrying"
      , "seeming"
      , "summon_dragon"
      , "telekinesis"
      , "telepathic_bond"
      , "teleportation_circle"
      , "wall_of_force"
      , "wall_of_stone"
      ]
    }
  , spellSlotProjection =
    { kind = "leveled_spell_slots"
    , resetCadence.kind = "long_rest"
    , slots = [ { count = 2, spellLevel = 1 } ]
    }
  , spellbookAccess =
    { choose = 6
    , kind = "spellbook"
    , spells =
      [ { spellId = "alarm", spellLevel = 1 }
      , { spellId = "burning_hands", spellLevel = 1 }
      , { spellId = "charm_person", spellLevel = 1 }
      , { spellId = "chromatic_orb", spellLevel = 1 }
      , { spellId = "color_spray", spellLevel = 1 }
      , { spellId = "comprehend_languages", spellLevel = 1 }
      , { spellId = "detect_magic", spellLevel = 1 }
      , { spellId = "disguise_self", spellLevel = 1 }
      , { spellId = "expeditious_retreat", spellLevel = 1 }
      , { spellId = "false_life", spellLevel = 1 }
      , { spellId = "feather_fall", spellLevel = 1 }
      , { spellId = "find_familiar", spellLevel = 1 }
      , { spellId = "floating_disk", spellLevel = 1 }
      , { spellId = "fog_cloud", spellLevel = 1 }
      , { spellId = "grease", spellLevel = 1 }
      , { spellId = "hideous_laughter", spellLevel = 1 }
      , { spellId = "ice_knife", spellLevel = 1 }
      , { spellId = "identify", spellLevel = 1 }
      , { spellId = "illusory_script", spellLevel = 1 }
      , { spellId = "jump", spellLevel = 1 }
      , { spellId = "longstrider", spellLevel = 1 }
      , { spellId = "mage_armor", spellLevel = 1 }
      , { spellId = "magic_missile", spellLevel = 1 }
      , { spellId = "protection_from_evil_and_good", spellLevel = 1 }
      , { spellId = "ray_of_sickness", spellLevel = 1 }
      , { spellId = "shield", spellLevel = 1 }
      , { spellId = "silent_image", spellLevel = 1 }
      , { spellId = "sleep", spellLevel = 1 }
      , { spellId = "thunderwave", spellLevel = 1 }
      , { spellId = "unseen_servant", spellLevel = 1 }
      , { spellId = "acid_arrow", spellLevel = 2 }
      , { spellId = "alter_self", spellLevel = 2 }
      , { spellId = "arcane_lock", spellLevel = 2 }
      , { spellId = "arcanists_magic_aura", spellLevel = 2 }
      , { spellId = "augury", spellLevel = 2 }
      , { spellId = "blindness_deafness", spellLevel = 2 }
      , { spellId = "blur", spellLevel = 2 }
      , { spellId = "continual_flame", spellLevel = 2 }
      , { spellId = "darkness", spellLevel = 2 }
      , { spellId = "darkvision", spellLevel = 2 }
      , { spellId = "detect_thoughts", spellLevel = 2 }
      , { spellId = "dragons_breath", spellLevel = 2 }
      , { spellId = "enhance_ability", spellLevel = 2 }
      , { spellId = "enlarge_reduce", spellLevel = 2 }
      , { spellId = "flaming_sphere", spellLevel = 2 }
      , { spellId = "gentle_repose", spellLevel = 2 }
      , { spellId = "gust_of_wind", spellLevel = 2 }
      , { spellId = "hold_person", spellLevel = 2 }
      , { spellId = "invisibility", spellLevel = 2 }
      , { spellId = "knock", spellLevel = 2 }
      , { spellId = "levitate", spellLevel = 2 }
      , { spellId = "locate_object", spellLevel = 2 }
      , { spellId = "magic_mouth", spellLevel = 2 }
      , { spellId = "magic_weapon", spellLevel = 2 }
      , { spellId = "mind_spike", spellLevel = 2 }
      , { spellId = "mirror_image", spellLevel = 2 }
      , { spellId = "misty_step", spellLevel = 2 }
      , { spellId = "phantasmal_force", spellLevel = 2 }
      , { spellId = "ray_of_enfeeblement", spellLevel = 2 }
      , { spellId = "rope_trick", spellLevel = 2 }
      , { spellId = "scorching_ray", spellLevel = 2 }
      , { spellId = "see_invisibility", spellLevel = 2 }
      , { spellId = "shatter", spellLevel = 2 }
      , { spellId = "spider_climb", spellLevel = 2 }
      , { spellId = "suggestion", spellLevel = 2 }
      , { spellId = "web", spellLevel = 2 }
      , { spellId = "animate_dead", spellLevel = 3 }
      , { spellId = "bestow_curse", spellLevel = 3 }
      , { spellId = "blink", spellLevel = 3 }
      , { spellId = "clairvoyance", spellLevel = 3 }
      , { spellId = "counterspell", spellLevel = 3 }
      , { spellId = "dispel_magic", spellLevel = 3 }
      , { spellId = "fear", spellLevel = 3 }
      , { spellId = "fireball", spellLevel = 3 }
      , { spellId = "fly", spellLevel = 3 }
      , { spellId = "gaseous_form", spellLevel = 3 }
      , { spellId = "glyph_of_warding", spellLevel = 3 }
      , { spellId = "haste", spellLevel = 3 }
      , { spellId = "hypnotic_pattern", spellLevel = 3 }
      , { spellId = "lightning_bolt", spellLevel = 3 }
      , { spellId = "magic_circle", spellLevel = 3 }
      , { spellId = "major_image", spellLevel = 3 }
      , { spellId = "nondetection", spellLevel = 3 }
      , { spellId = "phantom_steed", spellLevel = 3 }
      , { spellId = "protection_from_energy", spellLevel = 3 }
      , { spellId = "remove_curse", spellLevel = 3 }
      , { spellId = "sending", spellLevel = 3 }
      , { spellId = "sleet_storm", spellLevel = 3 }
      , { spellId = "slow", spellLevel = 3 }
      , { spellId = "speak_with_dead", spellLevel = 3 }
      , { spellId = "stinking_cloud", spellLevel = 3 }
      , { spellId = "tiny_hut", spellLevel = 3 }
      , { spellId = "tongues", spellLevel = 3 }
      , { spellId = "vampiric_touch", spellLevel = 3 }
      , { spellId = "water_breathing", spellLevel = 3 }
      , { spellId = "arcane_eye", spellLevel = 4 }
      , { spellId = "banishment", spellLevel = 4 }
      , { spellId = "black_tentacles", spellLevel = 4 }
      , { spellId = "blight", spellLevel = 4 }
      , { spellId = "charm_monster", spellLevel = 4 }
      , { spellId = "confusion", spellLevel = 4 }
      , { spellId = "conjure_minor_elementals", spellLevel = 4 }
      , { spellId = "control_water", spellLevel = 4 }
      , { spellId = "dimension_door", spellLevel = 4 }
      , { spellId = "divination", spellLevel = 4 }
      , { spellId = "fabricate", spellLevel = 4 }
      , { spellId = "faithful_hound", spellLevel = 4 }
      , { spellId = "fire_shield", spellLevel = 4 }
      , { spellId = "greater_invisibility", spellLevel = 4 }
      , { spellId = "ice_storm", spellLevel = 4 }
      , { spellId = "locate_creature", spellLevel = 4 }
      , { spellId = "phantasmal_killer", spellLevel = 4 }
      , { spellId = "polymorph", spellLevel = 4 }
      , { spellId = "resilient_sphere", spellLevel = 4 }
      , { spellId = "stone_shape", spellLevel = 4 }
      , { spellId = "stoneskin", spellLevel = 4 }
      , { spellId = "vitriolic_sphere", spellLevel = 4 }
      , { spellId = "wall_of_fire", spellLevel = 4 }
      , { spellId = "animate_objects", spellLevel = 5 }
      , { spellId = "arcane_hand", spellLevel = 5 }
      , { spellId = "cloudkill", spellLevel = 5 }
      , { spellId = "cone_of_cold", spellLevel = 5 }
      , { spellId = "conjure_elemental", spellLevel = 5 }
      , { spellId = "contact_other_plane", spellLevel = 5 }
      , { spellId = "creation", spellLevel = 5 }
      , { spellId = "dominate_person", spellLevel = 5 }
      , { spellId = "dream", spellLevel = 5 }
      , { spellId = "geas", spellLevel = 5 }
      , { spellId = "hold_monster", spellLevel = 5 }
      , { spellId = "legend_lore", spellLevel = 5 }
      , { spellId = "mislead", spellLevel = 5 }
      , { spellId = "modify_memory", spellLevel = 5 }
      , { spellId = "passwall", spellLevel = 5 }
      , { spellId = "planar_binding", spellLevel = 5 }
      , { spellId = "scrying", spellLevel = 5 }
      , { spellId = "seeming", spellLevel = 5 }
      , { spellId = "summon_dragon", spellLevel = 5 }
      , { spellId = "telekinesis", spellLevel = 5 }
      , { spellId = "telepathic_bond", spellLevel = 5 }
      , { spellId = "teleportation_circle", spellLevel = 5 }
      , { spellId = "wall_of_force", spellLevel = 5 }
      , { spellId = "wall_of_stone", spellLevel = 5 }
      ]
    }
  , spellcastingAbility = "int"
  , spellcastingFocuses = [ "arcane_focus", "spellbook" ]
  , spellcastingProgression =
    [ { atLevel = 1
      , cantripCount = 3
      , preparedSpellCount = 4
      , spellSlots = [ { count = 2, spellLevel = 1 } ]
      , spellbookSpellCount = 6
      }
    , { atLevel = 2
      , cantripCount = 3
      , preparedSpellCount = 5
      , spellSlots = [ { count = 3, spellLevel = 1 } ]
      , spellbookSpellCount = 8
      }
    , { atLevel = 3
      , cantripCount = 3
      , preparedSpellCount = 6
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 2, spellLevel = 2 } ]
      , spellbookSpellCount = 10
      }
    , { atLevel = 4
      , cantripCount = 4
      , preparedSpellCount = 7
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 3, spellLevel = 2 } ]
      , spellbookSpellCount = 12
      }
    , { atLevel = 5
      , cantripCount = 4
      , preparedSpellCount = 9
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 2, spellLevel = 3 }
        ]
      , spellbookSpellCount = 14
      }
    , { atLevel = 6
      , cantripCount = 4
      , preparedSpellCount = 10
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        ]
      , spellbookSpellCount = 16
      }
    , { atLevel = 7
      , cantripCount = 4
      , preparedSpellCount = 11
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 1, spellLevel = 4 }
        ]
      , spellbookSpellCount = 18
      }
    , { atLevel = 8
      , cantripCount = 4
      , preparedSpellCount = 12
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 2, spellLevel = 4 }
        ]
      , spellbookSpellCount = 20
      }
    , { atLevel = 9
      , cantripCount = 4
      , preparedSpellCount = 14
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 3, spellLevel = 4 }
        , { count = 1, spellLevel = 5 }
        ]
      , spellbookSpellCount = 22
      }
    , { atLevel = 10
      , cantripCount = 5
      , preparedSpellCount = 15
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        , { count = 3, spellLevel = 4 }
        , { count = 2, spellLevel = 5 }
        ]
      , spellbookSpellCount = 24
      }
    ]
  }
, startingEquipment =
  [ { coinsGp = 5
    , id = "option_a"
    , items = Some
      [ { itemName = None Text
        , authoredItemId = None Text
        , kind = "unit_ref"
        , quantity = Some 2
        , spellcastingFocusKind = None Text
        , unitId = Some "weapon_dagger"
        }
      , { itemName = None Text
        , kind = "unit_ref_with_spellcasting_focus"
        , quantity = None Natural
        , unitId = Some "weapon_quarterstaff"
        , authoredItemId = Some "Arcane Focus (Quarterstaff)"
        , spellcastingFocusKind = Some "arcane"
        }
      , { itemName = Some "Robe"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        , authoredItemId = None Text
        , spellcastingFocusKind = None Text
        }
      , { itemName = Some "Spellbook"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        , authoredItemId = None Text
        , spellcastingFocusKind = None Text
        }
      , { itemName = Some "Scholar's Pack"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        , authoredItemId = None Text
        , spellcastingFocusKind = None Text
        }
      ]
    , kind = "item_bundle"
    }
  , { coinsGp = 55
    , id = "option_b"
    , items =
        None
          ( List
              { itemName : Optional Text
              , kind : Text
              , quantity : Optional Natural
              , unitId : Optional Text
              , authoredItemId : Optional Text
              , spellcastingFocusKind : Optional Text
              }
          )
    , kind = "coin_grant"
    }
  ]
, subclassChoices = [ { level = 3, options = [ "subclass_wizard_evoker" ] } ]
, toolProficiencies.kind = "none"
, weaponProficiencies = [ { category = "simple", kind = "weapon_category" } ]
}
