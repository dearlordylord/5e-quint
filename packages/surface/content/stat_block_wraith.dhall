let T = ./_stat_block_types.dhall

in  { challengeRating = 5
, id = "stat_block_wraith"
, kind = "statBlock"
, name = "Wraith"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:19169-19250" }
, statBlock =
  { abilityScores =
    { cha = 15, con = 16, dex = 16, int = 12, str = 6, wis = 14 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ { description = None Text
      , kind = "executable"
      , name = None Text
      , procedure = Some
        { attackAbility = "dex"
        , attackBonus = { kind = "literal", value = 6 }
        , attackType = "melee"
        , kind = "attack_roll"
        , name = "Life Drain"
        , onHit =
          [ { amount = Some
              { expr = { dice = 4, dieSize = 8, flat = 3 }
              , kind = "fixed"
              , static = 21
              }
            , damageType = Some "necrotic"
            , kind = "damage"
            }
          , { amount =
                None
                  { expr : { dice : Natural, dieSize : Natural, flat : Natural }
                  , kind : Text
                  , static : Natural
                  }
            , damageType = None Text
            , kind = "decrease_hit_point_maximum_by_damage_taken"
            }
          ]
        , reachFeet = 5
        }
      , procedureOrdinal = 1
      , reason = None Text
      , resourceRefs.kind = "none"
      }
    , { description = Some
          "The wraith targets a Humanoid corpse within 10 feet of itself that has been dead for no longer than 1 minute. The target's spirit rises as a Specter in the space of its corpse or in the nearest unoccupied space. The specter is under the wraith's control. The wraith can have no more than seven specters under its control at a time."
      , kind = "textOnly"
      , name = Some "Create Specter"
      , procedure =
          None
            { attackAbility : Text
            , attackBonus : { kind : Text, value : Natural }
            , attackType : Text
            , kind : Text
            , name : Text
            , onHit :
                List
                  { amount :
                      Optional
                        { expr :
                            { dice : Natural
                            , dieSize : Natural
                            , flat : Natural
                            }
                        , kind : Text
                        , static : Natural
                        }
                  , damageType : Optional Text
                  , kind : Text
                  }
            , reachFeet : Natural
            }
      , procedureOrdinal = 2
      , reason = Some "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , alignment = { morality = "evil", order = "neutral" }
  , communication =
    { kind = "spoken_and_understood"
    , languages =
      { additionalLanguages = 2
      , kind = "named_plus_other_languages"
      , languages = [ "Common" ]
      }
    }
  , creatureType = "undead"
  , hp = { kind = "literal", value = 67 }
  , immunities =
    { conditions =
      [ "charmed"
      , "exhaustion"
      , "grappled"
      , "paralyzed"
      , "petrified"
      , "poisoned"
      , "prone"
      , "restrained"
      , "unconscious"
      ]
    , damageTypes = [ "necrotic", "poison" ]
    }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 12
  , resistances =
    { damageTypes =
      [ "acid", "bludgeoning", "cold", "fire", "piercing", "slashing" ]
    , kind = "fixed"
    }
  , savingThrowModifiers =
    [ { ability = "cha", modifier = +2 }
    , { ability = "con", modifier = +3 }
    , { ability = "dex", modifier = +3 }
    , { ability = "int", modifier = +1 }
    , { ability = "str", modifier = -2 }
    , { ability = "wis", modifier = +2 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , speeds =
    [ { feet = { kind = "literal", value = 5 }
      , hover = None Bool
      , kind = "walk"
      }
    , { feet = { kind = "literal", value = 60 }
      , hover = Some True
      , kind = "fly"
      }
    ]
  , traits =
    [ T.trait
        { name = "Incorporeal Movement"
        , description =
            "The wraith can move through other creatures and objects as if they were Difficult Terrain. It takes 5 (1d10) Force damage if it ends its turn inside an object."
        , effectKind = None Text
        }
    , T.trait
        { name = "Sunlight Sensitivity"
        , description =
            "While in sunlight, the wraith has Disadvantage on ability checks and attack rolls."
        , effectKind = Some "attack_roll_and_ability_check_disadvantage_in_sunlight"
        }
    ]
  }
}
