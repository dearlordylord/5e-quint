let S = ./_stat_block_types.dhall

in  { challengeRating = 5
    , id = "stat_block_giant_crocodile"
    , kind = "statBlock"
    , name = "Giant Crocodile"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:2222-2298" }
    , statBlock =
      { abilityScores =
        { cha = 7, con = 17, dex = 9, int = 2, str = 21, wis = 10 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { count = { kind = "literal", value = +1 }
                      , procedureOrdinal = 2
                      }
                    , rest =
                      [ { count = { kind = "literal", value = +1 }
                        , procedureOrdinal = 3
                        }
                      ]
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.meleeAttack
                  { name = "Bite"
                  , attackAbility = "str"
                  , attackBonus = +8
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 3
                          , dieSize = 10
                          , flat = Some +5
                          , static = 21
                          }
                    , rest =
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 15
                              , maxCreatureSize = Some "large"
                              , conditionWhileGrappled = Some "restrained"
                              , barredProcedureOrdinal = Some 3
                              }
                          )
                      ]
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 3
            , procedure =
                S.meleeAttack
                  { name = "Tail"
                  , attackAbility = "str"
                  , attackBonus = +8
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 3
                          , dieSize = 8
                          , flat = Some +5
                          , static = 18
                          }
                    , rest =
                      [ S.conditionIfSize
                          { condition = "prone", maxCreatureSize = "large" }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 85 }
      , initiative = { modifier = -1, score = 9 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +5 }
        , { ability = "dex", modifier = -1 }
        , { ability = "con", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -2 }
        ]
      , size = "huge"
      , skillModifiers = [ { modifier = +5, skill = "stealth" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 50 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Hold Breath"
            , description = "The crocodile can hold its breath for 1 hour."
            , effectKind = None Text
            }
        ]
      }
    }
