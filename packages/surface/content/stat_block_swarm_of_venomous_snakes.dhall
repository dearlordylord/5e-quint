let S = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_swarm_of_venomous_snakes"
    , kind = "statBlock"
    , name = "Swarm of Venomous Snakes"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:6280-6353" }
    , statBlock =
      { abilityScores =
        { cha = 3, con = 11, dex = 18, int = 1, str = 8, wis = 10 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Bites"
                  , attackAbility = "dex"
                  , attackBonus = +6
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damageWithAlternative
                          { damageType = "piercing"
                          , printed = S.rolledAmount { dice = 1, dieSize = 8, flat = Some +4, static = 8 }
                          , alternative = S.rolledAmount { dice = 1, dieSize = 4, flat = Some +4, static = 6 }
                          , when = S.sourceIsBloodied
                          }
                    , rest = [ S.damage { damageType = "poison", dice = 3, dieSize = 6, flat = None Integer, static = 10 } ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , swarm = { constituentSize = "tiny" }
      , hp = { kind = "literal", value = 36 }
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
      , initiative = { modifier = +4, score = 14 }
      , passivePerception = 10
      , resistances =
        { damageTypes = [ "bludgeoning", "piercing", "slashing" ]
        , kind = "fixed"
        }
      , savingThrowModifiers =
        [ { ability = "str", modifier = -1 }
        , { ability = "dex", modifier = +4 }
        , { ability = "con", modifier = +0 }
        , { ability = "int", modifier = -5 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -4 }
        ]
      , senses = [ { kind = "blindsight", rangeFeet = 10 } ]
      , size = "medium"
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 30 }, kind = "swim" }
        ]
      , traits =
        [ S.trait
            { name = "Swarm"
            , description =
                "The swarm can occupy another creature's space and vice versa, and the swarm can move through any opening large enough for a Tiny snake. The swarm can't regain Hit Points or gain Temporary Hit Points."
            , effectKind = None Text
            }
        ]
      }
    }
