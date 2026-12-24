let T = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_mimic"
    , kind = "statBlock"
    , name = "Mimic"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:11722-11803" }
    , statBlock =
      { abilityScores =
        { str = 17, dex = 12, con = 15, int = 5, wis = 13, cha = 8 }
      , ac.value = { kind = "literal", value = 12 }
      , actions =
        [ T.executable
            { procedureOrdinal = 1
            , procedure =
                T.withAdvantageWhen
                  T.AttackAdvantageCircumstance.target_is_grappled_by_source
                  ( T.meleeAttack
                      { name = "Bite"
                      , attackAbility = "str"
                      , attackBonus = +5
                      , reachFeet = 5
                      , onHit =
                        { first =
                            T.damageWithAlternative
                              { damageType = "piercing"
                              , printed =
                                  T.rolledAmount
                                      { dice = 1, dieSize = 8, flat = Some +3, static = 7 }
                              , alternative =
                                  T.rolledAmount
                                      { dice = 2, dieSize = 8, flat = Some +3, static = 12 }
                              , when = T.targetIsGrappledBySource
                              }
                        , rest =
                          [ T.damage
                              { damageType = "acid"
                              , dice = 1
                              , dieSize = 8
                              , flat = None Integer
                              , static = 4
                              }
                          ]
                        }
                      }
                  )
            }
        , T.executable
            { procedureOrdinal = 2
            , procedure =
                T.meleeAttack
                  { name = "Pseudopod"
                  , attackAbility = "str"
                  , attackBonus = +5
                  , reachFeet = 5
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "bludgeoning"
                          , dice = 1
                          , dieSize = 8
                          , flat = Some +3
                          , static = 7
                          }
                    , rest =
                      [ T.damage
                          { damageType = "acid"
                          , dice = 1
                          , dieSize = 8
                          , flat = None Integer
                          , static = 4
                          }
                      , T.grappleTarget
                          (   T.defaultGrappleTarget
                          //  { escapeDc = 13
                              , maxCreatureSize = Some "large"
                              , escapeCheckRollMode = Some "disadvantage"
                              }
                          )
                      ]
                    }
                  }
            }
        ]
      , bonusActions =
        [ T.textOnly
            { procedureOrdinal = 1
            , name = "Shape-Shift"
            , description =
                "The mimic shape-shifts to resemble a Medium or Small object while retaining its game statistics, or it returns to its true blob form. Any equipment it is wearing or carrying isn't transformed."
            , reason = "unsupported_action_shape"
            }
        ]
      , traits =
        [ T.trait
            { name = "Adhesive (Object Form Only)"
            , description =
                "The mimic adheres to anything that touches it. A Huge or smaller creature adhered to the mimic has the Grappled condition (escape DC 13). Ability checks made to escape this grapple have Disadvantage."
            , effectKind = None Text
            }
        ]
      , alignment = { order = "neutral", morality = "neutral" }
      , communication.kind = "none"
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 58 }
      , initiative = { modifier = +3, score = 13 }
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "str", modifier = +3 }
        , { ability = "dex", modifier = +1 }
        , { ability = "con", modifier = +2 }
        , { ability = "int", modifier = -3 }
        , { ability = "wis", modifier = +1 }
        , { ability = "cha", modifier = -1 }
        ]
      , skillModifiers = [ { skill = "stealth", modifier = +5 } ]
      , immunities =
        { conditions = Some [ "prone" ], damageTypes = Some [ "acid" ] }
      , senses =
        [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
      , size = "medium"
      , speeds =
        [ { kind = "walk"
          , feet = { kind = "literal", value = 20 }
          , hover = None Bool
          }
        ]
      }
    }
