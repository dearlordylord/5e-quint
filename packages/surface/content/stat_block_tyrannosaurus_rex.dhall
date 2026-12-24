let S = ./_stat_block_types.dhall

in  { challengeRating = 8
    , id = "stat_block_tyrannosaurus_rex"
    , kind = "statBlock"
    , name = "Tyrannosaurus Rex"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:6498-6568" }
    , statBlock =
      { abilityScores =
        { cha = 9, con = 19, dex = 10, int = 2, str = 25, wis = 12 }
      , ac.value = { kind = "literal", value = 13 }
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
                  , attackBonus = +10
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 4
                          , dieSize = 12
                          , flat = Some +7
                          , static = 33
                          }
                    , rest =
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 17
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
                  , attackBonus = +10
                  , reachFeet = 15
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 4
                          , dieSize = 8
                          , flat = Some +7
                          , static = 25
                          }
                    , rest =
                      [ S.conditionIfSize
                          { condition = "prone", maxCreatureSize = "huge" }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , creatureTypeTags = [ "dinosaur" ]
      , hp = { kind = "literal", value = 136 }
      , initiative = { modifier = +3, score = 13 }
      , passivePerception = 14
      , savingThrowModifiers =
        [ { ability = "str", modifier = +10 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +4 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +4 }
        , { ability = "cha", modifier = -1 }
        ]
      , size = "huge"
      , skillModifiers = [ { modifier = +4, skill = "perception" } ]
      , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
      }
    }
