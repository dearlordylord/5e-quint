let S = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_giant_boar"
    , kind = "statBlock"
    , name = "Giant Boar"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:1936-2007" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 16, dex = 10, int = 2, str = 17, wis = 7 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Gore"
                  , attackAbility = "str"
                  , attackBonus = +5
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 6
                          , flat = Some +3
                          , static = 10
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "large"
                          , condition = "prone"
                          , extraDamage = Some
                            { damageType = "piercing"
                            , dice = 2
                            , dieSize = 6
                            , flat = None Integer
                            , static = 7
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
      , hp = { kind = "literal", value = 42 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 8
      , savingThrowModifiers =
        [ { ability = "str", modifier = +5 }
        , { ability = "dex", modifier = +0 }
        , { ability = "con", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = -2 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "large"
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      , traits =
        [ S.trait
            { name = "Bloodied Fury"
            , description =
                "The boar has Advantage on melee attack rolls while it is Bloodied."
            , effectKind = Some "melee_attack_roll_advantage_while_bloodied"
            }
        ]
      }
    }
