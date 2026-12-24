let T = ./_stat_block_types.dhall

in  { challengeRating = 0.125
    , id = "stat_block_stirge"
    , kind = "statBlock"
    , name = "Stirge"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:16417-16483" }
    , statBlock =
      { abilityScores = { cha = 6, con = 11, dex = 16, int = 2, str = 4, wis = 8 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ T.executable
            { procedureOrdinal = 1
            , procedure =
                T.meleeAttack
                  { name = "Proboscis"
                  , attackAbility = "dex"
                  , attackBonus = +5
                  , reachFeet = 5
                  , onHit =
                      { first =
                          T.damage
                            { damageType = "piercing"
                            , dice = 1
                            , dieSize = 6
                            , flat = Some +3
                            , static = 6
                            }
                      , rest =
                          [ T.attachAndDrain
                              { damageType = "necrotic"
                              , turnStartDamage =
                                  { static = 5, dice = 2, dieSize = 4 }
                              , detachFeet = 5
                              }
                          ]
                      }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 5 }
      , initiative = { modifier = 3, score = 13 }
      , passivePerception = 9
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -2 }
        , { ability = "con", modifier = +0 }
        , { ability = "dex", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "str", modifier = -3 }
        , { ability = "wis", modifier = -1 }
        ]
      , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
      , size = "tiny"
      , speeds =
        [ { feet = { kind = "literal", value = 10 }, kind = "walk" }
        , { feet = { kind = "literal", value = 40 }, kind = "fly" }
        ]
      }
    }
