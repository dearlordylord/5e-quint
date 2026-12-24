let S = ./_stat_block_types.dhall

in  { challengeRating = 3
    , id = "stat_block_giant_scorpion"
    , kind = "statBlock"
    , name = "Giant Scorpion"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:3041-3110" }
    , statBlock =
      { abilityScores =
        { cha = 3, con = 15, dex = 13, int = 1, str = 16, wis = 9 }
      , ac.value = { kind = "literal", value = 15 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { count = { kind = "literal", value = +2 }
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
                  { name = "Claw"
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
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 13
                              , maxCreatureSize = Some "large"
                              , creatureLimit = 2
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
                  { name = "Sting"
                  , attackAbility = "str"
                  , attackBonus = +5
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 1
                          , dieSize = 8
                          , flat = Some +3
                          , static = 7
                          }
                    , rest =
                      [ S.damage
                          { damageType = "poison"
                          , dice = 2
                          , dieSize = 10
                          , flat = None Integer
                          , static = 11
                          }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 52 }
      , initiative = { modifier = +1, score = 11 }
      , passivePerception = 9
      , savingThrowModifiers =
        [ { ability = "str", modifier = +3 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +2 }
        , { ability = "int", modifier = -5 }
        , { ability = "wis", modifier = -1 }
        , { ability = "cha", modifier = -4 }
        ]
      , senses = [ { kind = "blindsight", rangeFeet = 60 } ]
      , size = "large"
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      }
    }
