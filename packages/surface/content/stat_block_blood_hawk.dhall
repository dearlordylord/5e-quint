let S = ./_stat_block_types.dhall

in  { challengeRating = 0.125
    , id = "stat_block_blood_hawk"
    , kind = "statBlock"
    , name = "Blood Hawk"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:569-641" }
    , statBlock =
      { abilityScores =
        { cha = 5, con = 10, dex = 14, int = 3, str = 6, wis = 14 }
      , ac.value = { kind = "literal", value = 12 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Beak"
                  , attackAbility = "dex"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damageWithAlternative
                          { damageType = "piercing"
                          , printed = S.rolledAmount { dice = 1, dieSize = 4, flat = Some +2, static = 4 }
                          , alternative = S.rolledAmount { dice = 1, dieSize = 8, flat = Some +2, static = 6 }
                          , when = S.targetIsBloodied
                          }
                    , rest = [] : List S.Effect
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 7 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 16
      , savingThrowModifiers =
        [ { ability = "str", modifier = -2 }
        , { ability = "dex", modifier = +2 }
        , { ability = "con", modifier = +0 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +2 }
        , { ability = "cha", modifier = -3 }
        ]
      , size = "small"
      , skillModifiers = [ { modifier = +6, skill = "perception" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 10 }, kind = "walk" }
        , { feet = { kind = "literal", value = 60 }, kind = "fly" }
        ]
      , traits =
        [ S.trait
            { name = "Pack Tactics"
            , description =
                "The hawk has Advantage on an attack roll against a creature if at least one of the hawk's allies is within 5 feet of the creature and the ally doesn't have the Incapacitated condition."
            , effectKind = Some
                "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target"
            }
        ]
      }
    }
