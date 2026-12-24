let S = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_giant_goat"
    , kind = "statBlock"
    , name = "Giant Goat"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:2593-2659" }
    , statBlock =
      { abilityScores =
        { cha = 6, con = 12, dex = 13, int = 3, str = 17, wis = 12 }
      , ac.value = { kind = "literal", value = 11 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Ram"
                  , attackAbility = "str"
                  , attackBonus = +5
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 1
                          , dieSize = 6
                          , flat = Some +3
                          , static = 6
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "large"
                          , condition = "prone"
                          , extraDamage = Some
                            { damageType = "bludgeoning"
                            , dice = 2
                            , dieSize = 4
                            , flat = None Integer
                            , static = 5
                            }
                          }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 19 }
      , initiative = { modifier = +1, score = 11 }
      , passivePerception = 13
      , savingThrowModifiers =
        [ { ability = "str", modifier = +5 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +1 }
        , { ability = "cha", modifier = -2 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "large"
      , skillModifiers = [ { modifier = +3, skill = "perception" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 40 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "climb" }
        ]
      }
    }
