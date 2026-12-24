let S = ./_stat_block_types.dhall

in  { challengeRating = 0.25
    , id = "stat_block_elk"
    , kind = "statBlock"
    , name = "Elk"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:1505-1571" }
    , statBlock =
      { abilityScores =
        { cha = 6, con = 11, dex = 10, int = 2, str = 16, wis = 10 }
      , ac.value = { kind = "literal", value = 10 }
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
                            , dice = 1
                            , dieSize = 6
                            , flat = None Integer
                            , static = 3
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
      , hp = { kind = "literal", value = 11 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 12
      , savingThrowModifiers =
        [ { ability = "str", modifier = +3 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +0 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -2 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "large"
      , skillModifiers = [ { modifier = +2, skill = "perception" } ]
      , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
      }
    }
