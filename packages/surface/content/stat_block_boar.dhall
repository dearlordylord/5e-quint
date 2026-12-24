let S = ./_stat_block_types.dhall

in  { challengeRating = 0.25
    , id = "stat_block_boar"
    , kind = "statBlock"
    , name = "Boar"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:643-714" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 14, dex = 11, int = 2, str = 13, wis = 9 }
      , ac.value = { kind = "literal", value = 11 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Gore"
                  , attackAbility = "str"
                  , attackBonus = +3
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 1
                          , dieSize = 6
                          , flat = Some +1
                          , static = 4
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "medium"
                          , condition = "prone"
                          , extraDamage = Some
                            { damageType = "piercing"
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
      , hp = { kind = "literal", value = 13 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 9
      , savingThrowModifiers =
        [ { ability = "str", modifier = +1 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +2 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = -1 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "medium"
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      , traits =
        [ S.trait
            { name = "Bloodied Fury"
            , description =
                "While Bloodied, the boar has Advantage on attack rolls."
            , effectKind = Some "attack_roll_advantage_while_bloodied"
            }
        ]
      }
    }
