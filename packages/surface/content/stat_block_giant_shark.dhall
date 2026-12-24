let S = ./_stat_block_types.dhall

in  { challengeRating = 5
    , id = "stat_block_giant_shark"
    , kind = "statBlock"
    , name = "Giant Shark"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:3191-3265" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 21, dex = 11, int = 1, str = 23, wis = 10 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { procedureOrdinal = 2
                      , count = { kind = "literal", value = +2 }
                      }
                    , rest = [] : List S.Dispatch
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.withAdvantageWhen
                  S.AttackAdvantageCircumstance.target_is_missing_hit_points
                  ( S.meleeAttack
                      { name = "Bite"
                      , attackAbility = "str"
                      , attackBonus = +9
                      , reachFeet = 5
                      , onHit =
                        { first =
                            S.damage
                              { damageType = "piercing"
                              , dice = 3
                              , dieSize = 10
                              , flat = Some +6
                              , static = 22
                              }
                        , rest = [] : List S.Effect
                        }
                      }
                  )
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 92 }
      , initiative = { modifier = +3, score = 13 }
      , passivePerception = 13
      , savingThrowModifiers =
        [ { ability = "str", modifier = +6 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +5 }
        , { ability = "int", modifier = -5 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -3 }
        ]
      , senses = [ { kind = "blindsight", rangeFeet = 60 } ]
      , size = "huge"
      , skillModifiers = [ { modifier = +3, skill = "perception" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 5 }, kind = "walk" }
        , { feet = { kind = "literal", value = 60 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Water Breathing"
            , description = "The shark can breathe only underwater."
            , effectKind = None Text
            }
        ]
      }
    }
