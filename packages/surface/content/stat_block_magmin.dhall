let T = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_magmin"
    , kind = "statBlock"
    , name = "Magmin"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:10916-10994" }
    , statBlock =
      { abilityScores =
        { str = 7, dex = 15, con = 12, int = 8, wis = 11, cha = 10 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ T.executable
            { procedureOrdinal = 1
            , procedure =
                T.meleeAttack
                  { name = "Touch"
                  , attackAbility = "dex"
                  , attackBonus = +4
                  , reachFeet = 5
                  , onHit =
                      { first =
                          T.damage
                            { damageType = "fire"
                            , dice = 2
                            , dieSize = 4
                            , flat = Some +2
                            , static = 7
                            }
                      , rest = [ T.startBurningUnlessWornOrCarried ]
                      }
                  }
            }
        ]
      , bonusActions =
        [ T.textOnly
            { procedureOrdinal = 1
            , name = "Ignited Illumination"
            , description =
                "The magmin sets itself ablaze or extinguishes its flames. While ablaze, the magmin sheds Bright Light in a 10-foot radius and Dim Light for an additional 10 feet."
            , reason = "unsupported_action_shape"
            }
        ]
      , traits =
        [ T.trait
            { name = "Death Burst"
            , description =
                "The magmin explodes when it dies. Dexterity Saving Throw: DC 11, each creature in a 10-foot Emanation originating from the magmin. Failure: 7 (2d6) Fire damage. Success: Half damage."
            , effectKind = None Text
            }
        ]
      , alignment = { order = "chaotic", morality = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Primordial (Ignan)" ] }
        }
      , creatureType = "elemental"
      , hp = { kind = "literal", value = 13 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = -2 }
        , { ability = "dex", modifier = +2 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = -1 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = +0 }
        ]
      , immunities =
        { conditions = None (List Text), damageTypes = Some [ "fire" ] }
      , senses =
        [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
      , size = "small"
      , speeds =
        [ { kind = "walk"
          , feet = { kind = "literal", value = 30 }
          , hover = None Bool
          }
        ]
      }
    }
