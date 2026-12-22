let S = ./_stat_block_types.dhall

in  { challengeRating = 0
    , id = "stat_block_goat"
    , kind = "statBlock"
    , name = "Goat"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:3781-3847" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 11, dex = 10, int = 2, str = 11, wis = 10 }
      , ac.value = { kind = "literal", value = 10 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Ram"
                  , attackAbility = "str"
                  , attackBonus = +2
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damageWithAlternative
                          { damageType = "bludgeoning"
                          , printed = S.staticAmount 1
                          , alternative = S.rolledAmount { dice = 1, dieSize = 4, flat = None Integer, static = 2 }
                          , when = (S.sourceMovedStraightTowardTarget { minimumMovementFeet = 20 })
                          }
                    , rest = [] : List S.Effect
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 4 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 12
      , savingThrowModifiers =
        [ { ability = "str", modifier = +2 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +0 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -3 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "medium"
      , skillModifiers = [ { modifier = +2, skill = "perception" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 40 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "climb" }
        ]
      }
    }
