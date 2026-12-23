let T = ./_stat_block_types.dhall

in  { challengeRating = 1
, id = "stat_block_specter"
, kind = "statBlock"
, name = "Specter"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15818-15893" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 11, dex = 14, int = 10, str = 1, wis = 10 }
  , ac.value = { kind = "literal", value = 12 }
  , actions =
    [ { kind = "executable"
      , procedure =
        { attackAbility = "dex"
        , attackBonus = { kind = "literal", value = 4 }
        , attackType = "melee"
        , kind = "attack_roll"
        , name = "Life Drain"
        , onHit =
          [ { amount = Some
              { expr = { dice = 2, dieSize = 6 }
              , kind = "fixed"
              , static = 7
              }
            , damageType = Some "necrotic"
            , kind = "damage"
            }
          , { amount =
                None
                  { expr : { dice : Natural, dieSize : Natural }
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
      , resourceRefs.kind = "none"
      }
    ]
  , alignment = { morality = "evil", order = "chaotic" }
  , communication =
    { kind = "understood_but_cannot_speak"
    , languages =
      { additionalLanguages = 1
      , kind = "named_plus_other_languages"
      , languages = [ "Common" ]
      }
    }
  , creatureType = "undead"
  , hp = { kind = "literal", value = 22 }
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
  , initiative = { modifier = 2, score = 12 }
  , passivePerception = 10
  , resistances =
    { damageTypes =
      [ "acid"
      , "bludgeoning"
      , "cold"
      , "fire"
      , "lightning"
      , "piercing"
      , "slashing"
      , "thunder"
      ]
    , kind = "fixed"
    }
  , savingThrowModifiers =
    [ { ability = "cha", modifier = +0 }
    , { ability = "con", modifier = +0 }
    , { ability = "dex", modifier = +2 }
    , { ability = "int", modifier = +0 }
    , { ability = "str", modifier = -5 }
    , { ability = "wis", modifier = +0 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "medium"
  , speeds =
    [ { feet = { kind = "literal", value = 30 }
      , hover = None Bool
      , kind = "walk"
      }
    , { feet = { kind = "literal", value = 50 }
      , hover = Some True
      , kind = "fly"
      }
    ]
  , traits =
    [ T.trait
        { name = "Incorporeal Movement"
        , description =
            "The specter can move through other creatures and objects as if they were Difficult Terrain. It takes 5 (1d10) Force damage if it ends its turn inside an object."
        , effectKind = None Text
        }
    , T.trait
        { name = "Sunlight Sensitivity"
        , description =
            "While in sunlight, the specter has Disadvantage on ability checks and attack rolls."
        , effectKind = Some "attack_roll_and_ability_check_disadvantage_in_sunlight"
        }
    ]
  }
}
