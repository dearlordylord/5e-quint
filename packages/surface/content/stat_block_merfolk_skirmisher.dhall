let T = ./_stat_block_types.dhall

in  { challengeRating = 0.125
    , id = "stat_block_merfolk_skirmisher"
    , kind = "statBlock"
    , name = "Merfolk Skirmisher"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:11566-11637" }
    , statBlock =
      { abilityScores =
        { str = 10, dex = 13, con = 12, int = 11, wis = 14, cha = 12 }
      , ac.value = { kind = "literal", value = 11 }
      , actions =
        [ T.executable
            { procedureOrdinal = 1
            , procedure =
                T.meleeOrRangedAttack
                  { name = "Ocean Spear"
                  , attackAbility = "str"
                  , attackBonus = +2
                  , reachFeet = 5
                  , rangeFeet = { normal = 20, long = 60 }
                  , thrownWeapon = Some (T.thrownAndReturnsTo "hand")
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "piercing"
                          , dice = 1
                          , dieSize = 6
                          , flat = None Integer
                          , static = 3
                          }
                    , rest =
                      [ T.damage
                          { damageType = "cold"
                          , dice = 1
                          , dieSize = 4
                          , flat = None Integer
                          , static = 2
                          }
                      , T.decreaseSpeed { feet = 10 }
                      ]
                    }
                  }
            }
        ]
      , traits =
        [ T.trait
            { name = "Amphibious"
            , description = "The merfolk can breathe air and water."
            , effectKind = None Text
            }
        ]
      , alignment = { order = "neutral", morality = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages =
          { kind = "named", languages = [ "Common", "Primordial (Aquan)" ] }
        }
      , creatureType = "elemental"
      , hp = { kind = "literal", value = 11 }
      , initiative = { modifier = +1, score = 11 }
      , passivePerception = 12
      , savingThrowModifiers =
        [ { ability = "str", modifier = +0 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +1 }
        , { ability = "int", modifier = +0 }
        , { ability = "wis", modifier = +2 }
        , { ability = "cha", modifier = +1 }
        ]
      , size = "medium"
      , speeds =
        [ { kind = "walk"
          , feet = { kind = "literal", value = 10 }
          , hover = None Bool
          }
        , { kind = "swim"
          , feet = { kind = "literal", value = 40 }
          , hover = None Bool
          }
        ]
      }
    }
