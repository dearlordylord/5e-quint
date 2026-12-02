let StartingItem
    : Type
    = { itemName : Optional Text
      , kind : Text
      , quantity : Optional Natural
      , unitId : Optional Text
      }

let StartingEquipmentOption
    : Type
    = { coinsGp : Natural
      , id : Text
      , items : Optional (List StartingItem)
      , kind : Text
      }

let fighter =
      { armorTraining =
          { categories = [ "light", "medium", "heavy", "shield" ]
          , kind = "trained"
          }
      , className = "fighter"

      , featureGrants =
        [ { level = 1, unitId = "fighter_fighting_style" }
        , { level = 1, unitId = "fighter_second_wind" }
        , { level = 1, unitId = "fighter_weapon_mastery" }
        , { level = 2, unitId = "fighter_action_surge" }
        , { level = 2, unitId = "fighter_tactical_mind" }
        , { level = 4, unitId = "fighter_ability_score_improvement_l4" }
        , { level = 5, unitId = "fighter_extra_attack" }
        , { level = 5, unitId = "fighter_tactical_shift" }
        , { level = 6, unitId = "fighter_ability_score_improvement_l4" }
        , { level = 8, unitId = "fighter_ability_score_improvement_l4" }
        , { level = 9, unitId = "fighter_indomitable" }
        , { level = 9, unitId = "fighter_tactical_master" }
        , { level = 11, unitId = "fighter_two_extra_attacks" }
        , { level = 12, unitId = "fighter_ability_score_improvement_l4" }
        , { level = 20, unitId = "fighter_three_extra_attacks" }
        ]
      , hitPointDie = 10
      , id = "class_fighter"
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
      , name = "Fighter"
      , primaryAbilities = { abilities = [ "str", "dex" ], kind = "any_of" }
      , provenance =
        { kind = "srd-5.2.1"
        , section = "classes.md:4579-4614; classes.md#Becoming a Fighter …; classes.md#Fighter Class Features; classes.md#Fighter Subclass: Champion"
        }
      , savingThrowProficiencies = [ "str", "con" ]
      , skillProficiencyChoice =
        { choose = 2
        , options =
          [ "acrobatics"
          , "animal_handling"
          , "athletics"
          , "history"
          , "insight"
          , "intimidation"
          , "persuasion"
          , "perception"
          , "survival"
          ]
        }
      , subclassChoices =
        [ { level = 3, options = [ "subclass_fighter_champion" ] } ]
      , toolProficiencies = { kind = "none" }
      , startingEquipment =
        [ { coinsGp = 4
          , id = "option_a"
          , items = Some
            [ { itemName = None Text
              , kind = "unit_ref"
              , quantity = None Natural
              , unitId = Some "armor_chain_mail"
              }
            , { itemName = Some "Greatsword"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Flail"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Javelin"
              , kind = "draft_owned_item"
              , quantity = Some 8
              , unitId = None Text
              }
            , { itemName = Some "Dungeoneer's Pack"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            ]
          , kind = "item_bundle"
          }
        , { coinsGp = 11
          , id = "option_b"
          , items = Some
            [ { itemName = None Text
              , kind = "unit_ref"
              , quantity = None Natural
              , unitId = Some "armor_studded_leather_armor"
              }
            , { itemName = Some "Scimitar"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Shortsword"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Longbow"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Arrows"
              , kind = "draft_owned_item"
              , quantity = Some 20
              , unitId = None Text
              }
            , { itemName = Some "Quiver"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            , { itemName = Some "Dungeoneer's Pack"
              , kind = "draft_owned_item"
              , quantity = None Natural
              , unitId = None Text
              }
            ]
          , kind = "item_bundle"
          }
        , { coinsGp = 155
          , id = "option_c"
          , items = None (List StartingItem)
          , kind = "coin_grant"
          }
        ] : List StartingEquipmentOption
      , weaponProficiencies =
        [ { category = "simple", kind = "weapon_category" }
        , { category = "martial", kind = "weapon_category" }
        ]
      }

in  fighter
