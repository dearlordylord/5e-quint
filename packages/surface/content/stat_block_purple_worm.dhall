let S = ./_stat_block_types.dhall

in  { challengeRating = 15
    , id = "stat_block_purple_worm"
    , kind = "statBlock"
    , name = "Purple Worm"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:13559-13641" }
    , statBlock =
      { abilityScores = { cha = 4, con = 22, dex = 7, int = 1, str = 28, wis = 8 }
      , ac.value = { kind = "literal", value = 18 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { count = { kind = "literal", value = +1 }
                      , procedureOrdinal = 2
                      }
                    , rest =
                      [ { count = { kind = "literal", value = +1 }
                        , procedureOrdinal = 3
                        }
                      ]
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.meleeAttack
                  { name = "Bite"
                  , attackAbility = "str"
                  , attackBonus = +14
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 3
                          , dieSize = 8
                          , flat = Some +9
                          , static = 22
                          }
                    , rest =
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 19
                              , maxCreatureSize = Some "large"
                              , conditionWhileGrappled = Some "restrained"
                              }
                          )
                      ]
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 3
            , procedure =
                S.meleeAttack
                  { name = "Tail Stinger"
                  , attackAbility = "str"
                  , attackBonus = +14
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 6
                          , flat = Some +9
                          , static = 16
                          }
                    , rest =
                      [ S.damage
                          { damageType = "poison"
                          , dice = 10
                          , dieSize = 6
                          , flat = None Integer
                          , static = 35
                          }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , bonusActions =
        [ { description =
              "Strength Saving Throw: DC 19, one Large or smaller creature Grappled by the worm (it can have up to three creatures swallowed at a time). Failure: The target is swallowed by the worm, and the Grappled condition ends. A swallowed creature has the Blinded and Restrained conditions, has Total Cover against attacks and other effects outside the worm, and takes 17 (5d6) Acid damage at the start of each of the worm's turns. If the worm takes 30 damage or more on a single turn from a creature inside it, the worm must succeed on a DC 21 Constitution saving throw at the end of that turn or regurgitate all swallowed creatures, each of which falls in a space within 5 feet of the worm and has the Prone condition. If the worm dies, any swallowed creature no longer has the Restrained condition and can escape from the corpse using 20 feet of movement, exiting Prone."
          , kind = "textOnly"
          , name = "Swallow"
          , procedureOrdinal = 1
          , reason = "unsupported_action_shape"
          , resourceRefs.kind = "none"
          }
        ]
      , communication.kind = "none"
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 247 }
      , initiative = { modifier = 3, score = 13 }
      , passivePerception = 9
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -3 }
        , { ability = "con", modifier = +11 }
        , { ability = "dex", modifier = -2 }
        , { ability = "int", modifier = -5 }
        , { ability = "str", modifier = +9 }
        , { ability = "wis", modifier = +4 }
        ]
      , senses =
        [ { kind = "blindsight", rangeFeet = 30 }
        , { kind = "tremorsense", rangeFeet = 60 }
        ]
      , size = "gargantuan"
      , speeds =
        [ { feet = { kind = "literal", value = 50 }, kind = "walk" }
        , { feet = { kind = "literal", value = 50 }, kind = "burrow" }
        ]
      , traits =
        [ { description =
              "The worm can burrow through solid rock at half its Burrow Speed and leaves a 10-foot-diameter tunnel in its wake."
          , name = "Tunneler"
          }
        ]
      }
    }
