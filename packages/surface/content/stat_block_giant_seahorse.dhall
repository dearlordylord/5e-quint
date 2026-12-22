let S = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_giant_seahorse"
    , kind = "statBlock"
    , name = "Giant Seahorse"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:3112-3189" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 11, dex = 12, int = 2, str = 15, wis = 12 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Ram"
                  , attackAbility = "str"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damageWithAlternative
                          { damageType = "bludgeoning"
                          , printed = S.rolledAmount { dice = 2, dieSize = 6, flat = Some +2, static = 9 }
                          , alternative = S.rolledAmount { dice = 2, dieSize = 8, flat = Some +2, static = 11 }
                          , when = (S.sourceMovedStraightTowardTarget { minimumMovementFeet = 20 })
                          }
                    , rest = [] : List S.Effect
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 16 }
      , initiative = { modifier = +1, score = 11 }
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "str", modifier = +2 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +0 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +1 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "large"
      , speeds =
        [ { feet = { kind = "literal", value = 5 }, kind = "walk" }
        , { feet = { kind = "literal", value = 40 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Water Breathing"
            , description = "The seahorse can breathe only underwater."
            , effectKind = None Text
            }
        ]
      , bonusActions =
        [ S.textOnly
            { procedureOrdinal = 1
            , name = "Bubble Dash"
            , description =
                "While underwater, the seahorse moves up to half its Swim Speed without provoking Opportunity Attacks."
            , reason = "unsupported_procedure_family"
            }
        ]
      }
    }
