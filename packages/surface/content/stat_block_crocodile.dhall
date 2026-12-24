let S = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_crocodile"
    , kind = "statBlock"
    , name = "Crocodile"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:1073-1145" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 13, dex = 10, int = 2, str = 15, wis = 10 }
      , ac.value = { kind = "literal", value = 12 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Bite"
                  , attackAbility = "str"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 1
                          , dieSize = 8
                          , flat = Some +2
                          , static = 6
                          }
                    , rest =
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 12
                              , maxCreatureSize = Some "medium"
                              , conditionWhileGrappled = Some "restrained"
                              }
                          )
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 13 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +2 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "large"
      , skillModifiers = [ { modifier = +2, skill = "stealth" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 20 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "swim" }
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
