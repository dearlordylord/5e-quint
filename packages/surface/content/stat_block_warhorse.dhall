let S = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_warhorse"
    , kind = "statBlock"
    , name = "Warhorse"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:6711-6776" }
    , statBlock =
      { abilityScores =
        { cha = 7, con = 13, dex = 12, int = 2, str = 18, wis = 12 }
      , ac.value = { kind = "literal", value = 11 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Hooves"
                  , attackAbility = "str"
                  , attackBonus = +6
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 2
                          , dieSize = 4
                          , flat = Some +4
                          , static = 9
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
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "str", modifier = +4 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +3 }
        , { ability = "cha", modifier = -2 }
        ]
      , size = "large"
      , speeds = [ { feet = { kind = "literal", value = 60 }, kind = "walk" } ]
      }
    }
