let S = ./_stat_block_types.dhall

in  { challengeRating = 1
    , id = "stat_block_swarm_of_piranhas"
    , kind = "statBlock"
    , name = "Swarm of Piranhas"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:6050-6125" }
    , statBlock =
      { abilityScores =
        { cha = 2, con = 9, dex = 16, int = 1, str = 13, wis = 7 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.withAdvantageWhen
                  S.AttackAdvantageCircumstance.target_is_missing_hit_points
                  ( S.meleeAttack
                      { name = "Bites"
                      , attackAbility = "dex"
                      , attackBonus = +5
                      , reachFeet = 5
                      , onHit =
                        { first =
                            S.damageWithAlternative
                              { damageType = "piercing"
                              , printed =
                                  S.rolledAmount
                                      { dice = 2, dieSize = 4, flat = Some +3, static = 8 }
                              , alternative =
                                  S.rolledAmount
                                      { dice = 1, dieSize = 4, flat = Some +3, static = 5 }
                              , when = S.sourceIsBloodied
                              }
                        , rest = [] : List S.Effect
                        }
                      }
                  )
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , swarm = { constituentSize = "tiny" }
      , hp = { kind = "literal", value = 28 }
      , immunities.conditions
        =
        [ "charmed"
        , "frightened"
        , "grappled"
        , "paralyzed"
        , "petrified"
        , "prone"
        , "restrained"
        , "stunned"
        ]
      , initiative = { modifier = +3, score = 13 }
      , passivePerception = 8
      , resistances =
        { damageTypes = [ "bludgeoning", "piercing", "slashing" ]
        , kind = "fixed"
        }
      , savingThrowModifiers =
        [ { ability = "str", modifier = +1 }
        , { ability = "dex", modifier = +3 }
        , { ability = "con", modifier = -1 }
        , { ability = "int", modifier = -5 }
        , { ability = "wis", modifier = -2 }
        , { ability = "cha", modifier = -4 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "medium"
      , speeds =
        [ { feet = { kind = "literal", value = 5 }, kind = "walk" }
        , { feet = { kind = "literal", value = 40 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Swarm"
            , description =
                "The swarm can occupy another creature's space and vice versa, and the swarm can move through any opening large enough for a Tiny piranha. The swarm can't regain Hit Points or gain Temporary Hit Points."
            , effectKind = None Text
            }
        , S.trait
            { name = "Water Breathing"
            , description = "The swarm can breathe only underwater."
            , effectKind = None Text
            }
        ]
      }
    }
