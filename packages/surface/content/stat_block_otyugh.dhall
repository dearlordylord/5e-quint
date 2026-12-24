let T = ./_stat_block_types.dhall

in  { challengeRating = 5
    , id = "stat_block_otyugh"
    , kind = "statBlock"
    , name = "Otyugh"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:12662-12733" }
    , statBlock =
      { abilityScores =
        { str = 16, dex = 11, con = 19, int = 6, wis = 13, cha = 6 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ T.executable
            { procedureOrdinal = 1
            , procedure =
                T.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { procedureOrdinal = 2
                      , count = { kind = "literal", value = +1 }
                      }
                    , rest =
                      [ { procedureOrdinal = 3
                        , count = { kind = "literal", value = +2 }
                        }
                      ]
                    }
                  }
            }
        , T.executable
            { procedureOrdinal = 2
            , procedure =
                T.meleeAttack
                  { name = "Bite"
                  , attackAbility = "str"
                  , attackBonus = +6
                  , reachFeet = 5
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 8
                          , flat = Some +3
                          , static = 12
                          }
                    , rest =
                      [ T.conditionUntilLongRestSave
                          { condition = "poisoned"
                          , ability = "con"
                          , dc = 15
                          , hitPointMaximumDecrease =
                            { dice = 1, dieSize = 10, static = 5 }
                          }
                      ]
                    }
                  }
            }
        , T.executable
            { procedureOrdinal = 3
            , procedure =
                T.meleeAttack
                  { name = "Tentacle"
                  , attackAbility = "str"
                  , attackBonus = +6
                  , reachFeet = 10
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 8
                          , flat = Some +3
                          , static = 12
                          }
                    , rest =
                      [ T.grappleTarget
                          (   T.defaultGrappleTarget
                          //  { escapeDc = 13
                              , maxCreatureSize = Some "medium"
                              , creatureLimit = 2
                              }
                          )
                      ]
                    }
                  }
            }
        , T.textOnly
            { procedureOrdinal = 4
            , name = "Tentacle Slam"
            , description =
                "Constitution Saving Throw: DC 14, each creature Grappled by the otyugh. Failure: 16 (3d8 + 3) Bludgeoning damage, and the target has the Stunned condition until the start of the otyugh's next turn. Success: Half damage only."
            , reason = "unsupported_action_shape"
            }
        ]
      , alignment = { order = "neutral", morality = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Otyugh" ] }
        , telepathy = Some
          { rangeFeet = 120
          , response = Some "receiving_creature_cannot_respond"
          , requiresLanguageUnderstanding =
              None { kind : Text, languages : List Text }
          }
        }
      , creatureType = "aberration"
      , hp = { kind = "literal", value = 104 }
      , initiative = { modifier = +0, score = 10 }
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -2 }
        , { ability = "con", modifier = +7 }
        , { ability = "dex", modifier = +0 }
        , { ability = "int", modifier = -2 }
        , { ability = "str", modifier = +3 }
        , { ability = "wis", modifier = +1 }
        ]
      , senses =
        [ { kind = "darkvision", rangeFeet = 120, qualifier = None Text } ]
      , size = "large"
      , speeds =
        [ { kind = "walk"
          , feet = { kind = "literal", value = 30 }
          , hover = None Bool
          }
        ]
      }
    }
