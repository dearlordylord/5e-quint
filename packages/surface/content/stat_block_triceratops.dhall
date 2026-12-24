let S = ./_stat_block_types.dhall

in  { challengeRating = 5
    , id = "stat_block_triceratops"
    , kind = "statBlock"
    , name = "Triceratops"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:6429-6496" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 17, dex = 9, int = 2, str = 22, wis = 11 }
      , ac.value = { kind = "literal", value = 14 }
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
                S.meleeAttack
                  { name = "Gore"
                  , attackAbility = "str"
                  , attackBonus = +9
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 12
                          , flat = Some +6
                          , static = 19
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "huge"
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
      , creatureTypeTags = [ "dinosaur" ]
      , hp = { kind = "literal", value = 114 }
      , initiative = { modifier = -1, score = 9 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +6 }
        , { ability = "dex", modifier = -1 }
        , { ability = "con", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "huge"
      , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
      }
    }
