let S = ./_stat_block_types.dhall

in  { challengeRating = 11
    , id = "stat_block_roc"
    , kind = "statBlock"
    , name = "Roc"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:14238-14314" }
    , statBlock =
      { abilityScores = { cha = 9, con = 20, dex = 10, int = 3, str = 28, wis = 10 }
      , ac.value = { kind = "literal", value = 15 }
      , actions =
        [ S.textOnly
            { procedureOrdinal = 1
            , name = "Multiattack"
            , description = "The roc makes two Beak attacks. It can replace one attack with a Talons attack."
            , reason = "unsupported_action_shape"
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.meleeAttack
                  { name = "Beak"
                  , attackAbility = "str"
                  , attackBonus = +13
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 3
                          , dieSize = 12
                          , flat = Some +9
                          , static = 28
                          }
                    , rest = [] : List S.Effect
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 3
            , procedure =
                S.meleeAttack
                  { name = "Talons"
                  , attackAbility = "str"
                  , attackBonus = +13
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "slashing"
                          , dice = 4
                          , dieSize = 6
                          , flat = Some +9
                          , static = 23
                          }
                    , rest =
                      [ S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 19
                              , maxCreatureSize = Some "huge"
                              , conditionWhileGrappled = Some "restrained"
                              }
                          )
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , bonusActions =
        [ { description =
              "If the roc has a creature Grappled, the roc flies up to half its Fly Speed without provoking Opportunity Attacks and drops that creature."
          , kind = "textOnly"
          , name = "Swoop"
          , procedureOrdinal = 1
          , reason = "unsupported_action_shape"
          , resourceRefs = { kind = "some", ordinals = [ 1 ] }
          }
        ]
      , communication.kind = "none"
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 248 }
      , initiative = { modifier = 8, score = 18 }
      , passivePerception = 18
      , resources =
        [ { limit = { kind = "recharge", minimumRoll = 5 }
          , ordinal = 1
          , ownership = "shared"
          }
        ]
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -1 }
        , { ability = "con", modifier = +5 }
        , { ability = "dex", modifier = +4 }
        , { ability = "int", modifier = -4 }
        , { ability = "str", modifier = +9 }
        , { ability = "wis", modifier = +4 }
        ]
      , size = "gargantuan"
      , skillModifiers = [ { modifier = 8, skill = "perception" } ]
      , speeds =
        [ { feet = { kind = "literal", value = 20 }, kind = "walk" }
        , { feet = { kind = "literal", value = 120 }, kind = "fly" }
        ]
      }
    }
