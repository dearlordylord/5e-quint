let S = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_giant_elk"
    , kind = "statBlock"
    , name = "Giant Elk"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:2371-2438" }
    , statBlock =
      { abilityScores =
        { cha = 10, con = 14, dex = 18, int = 7, str = 19, wis = 14 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.meleeAttack
                  { name = "Ram"
                  , attackAbility = "str"
                  , attackBonus = +6
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 2
                          , dieSize = 6
                          , flat = Some +4
                          , static = 11
                          }
                    , rest =
                      [ S.damage
                          { damageType = "radiant"
                          , dice = 2
                          , dieSize = 4
                          , flat = None Integer
                          , static = 5
                          }
                      , S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "huge"
                          , condition = "prone"
                          , extraDamage = Some
                            { damageType = "bludgeoning"
                            , dice = 2
                            , dieSize = 4
                            , flat = None Integer
                            , static = 5
                            }
                          }
                      ]
                    }
                  }
            }
        ]
      , alignment = { morality = "good", order = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Celestial" ] }
        , additionallyUnderstoodButCannotSpeak = Some
          { kind = "named", languages = [ "Common", "Elvish", "Sylvan" ] }
        }
      , creatureType = "celestial"
      , hp = { kind = "literal", value = 42 }
      , initiative = { modifier = +6, score = 16 }
      , passivePerception = 14
      , resistances =
        { damageTypes = [ "necrotic", "radiant" ], kind = "fixed" }
      , savingThrowModifiers =
        [ { ability = "str", modifier = +6 }
        , { ability = "dex", modifier = +6 }
        , { ability = "con", modifier = +2 }
        , { ability = "int", modifier = -2 }
        , { ability = "wis", modifier = +2 }
        , { ability = "cha", modifier = +0 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 90 } ]
      , size = "huge"
      , skillModifiers = [ { modifier = +4, skill = "perception" } ]
      , speeds = [ { feet = { kind = "literal", value = 60 }, kind = "walk" } ]
      }
    }
