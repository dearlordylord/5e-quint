{ armorTraining =
  { categories = [ "light", "medium", "heavy", "shield" ], kind = "trained" }
, className = "paladin"

, featureGrants =
  [ { level = 1, unitId = "paladin_lay_on_hands" }
  , { level = 1, unitId = "paladin_weapon_mastery" }
  , { level = 2, unitId = "paladin_fighting_style" }
  , { level = 2, unitId = "paladin_paladins_smite" }
  , { level = 3, unitId = "paladin_channel_divinity" }
  , { level = 3, unitId = "paladin_divine_sense" }
  , { level = 4, unitId = "paladin_ability_score_improvement_l4" }
  , { level = 5, unitId = "paladin_extra_attack" }
  , { level = 5, unitId = "paladin_faithful_steed" }
  , { level = 6, unitId = "paladin_aura_of_protection" }
  , { level = 8, unitId = "paladin_ability_score_improvement_l4" }
  , { level = 9, unitId = "paladin_abjure_foes" }
  , { level = 10, unitId = "paladin_aura_of_courage" }
  , { level = 11, unitId = "paladin_radiant_strikes" }
  , { level = 18, unitId = "paladin_aura_expansion" }
  ]
, hitPointDie = 10
, id = "class_paladin"
, kind = "class"
, multiclassProficiencies =
  { kind = "fixed"
  , proficiencies =
    [ { category = "martial", kind = "weapon_category" }
    , { category = "light", kind = "armor_category" }
    , { category = "medium", kind = "armor_category" }
    , { category = "shield", kind = "armor_category" }
    ]
  }
, name = "Paladin"
, primaryAbilities = { abilities = [ "str", "cha" ], kind = "all_of" }
, provenance =
  { kind = "srd-5.2.1"
  , section = "classes.md:5290-5325; classes.md#Becoming a Paladin …; classes.md#Paladin Class Features; classes.md#Paladin Subclass: Oath of Devotion; classes.md#Paladin Spell List"
  }
, savingThrowProficiencies = [ "wis", "cha" ]
, skillProficiencyChoice =
  { choose = 2
  , options =
    [ "athletics"
    , "insight"
    , "intimidation"
    , "medicine"
    , "persuasion"
    , "religion"
    ]
  }
, spellcasting =
  { featureLevel = 1
  , kind = "list_prepared_spellcasting_progression_creation"
  , preparedAccess =
    { changeOn = { kind = "long_rest", replacementCount = 1 }
    , choose = 2
    , kind = "prepared_from_class_spell_list"
    , spells =
      [ { spellId = "bless", spellLevel = 1 }
      , { spellId = "command", spellLevel = 1 }
      , { spellId = "cure_wounds", spellLevel = 1 }
      , { spellId = "detect_evil_and_good", spellLevel = 1 }
      , { spellId = "detect_magic", spellLevel = 1 }
      , { spellId = "detect_poison_and_disease", spellLevel = 1 }
      , { spellId = "divine_favor", spellLevel = 1 }
      , { spellId = "divine_smite", spellLevel = 1 }
      , { spellId = "heroism", spellLevel = 1 }
      , { spellId = "protection_from_evil_and_good", spellLevel = 1 }
      , { spellId = "purify_food_and_drink", spellLevel = 1 }
      , { spellId = "searing_smite", spellLevel = 1 }
      , { spellId = "shield_of_faith", spellLevel = 1 }
      , { spellId = "aid", spellLevel = 2 }
      , { spellId = "find_steed", spellLevel = 2 }
      , { spellId = "gentle_repose", spellLevel = 2 }
      , { spellId = "lesser_restoration", spellLevel = 2 }
      , { spellId = "locate_object", spellLevel = 2 }
      , { spellId = "magic_weapon", spellLevel = 2 }
      , { spellId = "prayer_of_healing", spellLevel = 2 }
      , { spellId = "protection_from_poison", spellLevel = 2 }
      , { spellId = "shining_smite", spellLevel = 2 }
      , { spellId = "warding_bond", spellLevel = 2 }
      , { spellId = "zone_of_truth", spellLevel = 2 }
      , { spellId = "create_food_and_water", spellLevel = 3 }
      , { spellId = "daylight", spellLevel = 3 }
      , { spellId = "dispel_magic", spellLevel = 3 }
      , { spellId = "magic_circle", spellLevel = 3 }
      , { spellId = "remove_curse", spellLevel = 3 }
      , { spellId = "revivify", spellLevel = 3 }
      ]
    }
  , spellSlotProjection =
    { kind = "leveled_spell_slots"
    , resetCadence.kind = "long_rest"
    , slots = [ { count = 2, spellLevel = 1 } ]
    }
  , spellcastingAbility = "cha"
  , spellcastingFocus = "holy_symbol"
  , spellcastingProgression =
    [ { atLevel = 1
      , cantripCount = 0
      , preparedSpellCount = 2
      , spellSlots = [ { count = 2, spellLevel = 1 } ]
      }
    , { atLevel = 2
      , cantripCount = 0
      , preparedSpellCount = 3
      , spellSlots = [ { count = 2, spellLevel = 1 } ]
      }
    , { atLevel = 3
      , cantripCount = 0
      , preparedSpellCount = 4
      , spellSlots = [ { count = 3, spellLevel = 1 } ]
      }
    , { atLevel = 4
      , cantripCount = 0
      , preparedSpellCount = 5
      , spellSlots = [ { count = 3, spellLevel = 1 } ]
      }
    , { atLevel = 5
      , cantripCount = 0
      , preparedSpellCount = 6
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 2, spellLevel = 2 } ]
      }
    , { atLevel = 6
      , cantripCount = 0
      , preparedSpellCount = 6
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 2, spellLevel = 2 } ]
      }
    , { atLevel = 7
      , cantripCount = 0
      , preparedSpellCount = 7
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 3, spellLevel = 2 } ]
      }
    , { atLevel = 8
      , cantripCount = 0
      , preparedSpellCount = 7
      , spellSlots =
        [ { count = 4, spellLevel = 1 }, { count = 3, spellLevel = 2 } ]
      }
    , { atLevel = 9
      , cantripCount = 0
      , preparedSpellCount = 9
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 2, spellLevel = 3 }
        ]
      }
    , { atLevel = 10
      , cantripCount = 0
      , preparedSpellCount = 9
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 2, spellLevel = 3 }
        ]
      }
    , { atLevel = 11
      , cantripCount = 0
      , preparedSpellCount = 10
      , spellSlots =
        [ { count = 4, spellLevel = 1 }
        , { count = 3, spellLevel = 2 }
        , { count = 3, spellLevel = 3 }
        ]
      }
    ]
  }
, startingEquipment =
  [ { coinsGp = 9
    , id = "option_a"
    , items = Some
      [ { itemName = Some "Chain Mail"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        }
      , { itemName = Some "Shield"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        }
      , { itemName = Some "Longsword"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        }
      , { itemName = None Text
        , kind = "unit_ref"
        , quantity = Some 6
        , unitId = Some "weapon_javelin"
        }
      , { itemName = Some "Holy Symbol"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        }
      , { itemName = Some "Priest's Pack"
        , kind = "draft_owned_item"
        , quantity = None Natural
        , unitId = None Text
        }
      ]
    , kind = "item_bundle"
    }
  , { coinsGp = 150
    , id = "option_b"
    , items =
        None
          ( List
              { itemName : Optional Text
              , kind : Text
              , quantity : Optional Natural
              , unitId : Optional Text
              }
          )
    , kind = "coin_grant"
    }
  ]
, subclassChoices =
  [ { level = 3, options = [ "subclass_paladin_oath_of_devotion" ] } ]
, toolProficiencies.kind = "none"
, weaponProficiencies =
  [ { category = "simple", kind = "weapon_category" }
  , { category = "martial", kind = "weapon_category" }
  ]
}
