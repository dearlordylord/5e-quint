let S = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_rhinoceros"
    , kind = "statBlock"
    , name = "Rhinoceros"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:5465-5530" }
    , statBlock =
      { abilityScores =
        { cha = 6, con = 15, dex = 8, int = 2, str = 21, wis = 12 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Gore"
                  , attackAbility = "str"
                  , attackBonus = +7
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 8
                          , flat = Some +5
                          , static = 14
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "large"
                          , condition = "prone"
                          , extraDamage = Some
                            { damageType = "piercing"
                            , dice = 2
                            , dieSize = 8
                            , flat = None Integer
                            , static = 9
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
      , hp = { kind = "literal", value = 45 }
      , initiative = { modifier = -1, score = 9 }
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "str", modifier = +5 }
        , { ability = "dex", modifier = -1 }
        , { ability = "con", modifier = +2 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +1 }
        , { ability = "cha", modifier = -2 }
        ]
      , size = "large"
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      }
    }
