let S = ./_stat_block_types.dhall

in  { challengeRating = 4
    , id = "stat_block_elephant"
    , kind = "statBlock"
    , name = "Elephant"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:1430-1503" }
    , statBlock =
      { abilityScores =
        { cha = 6, con = 17, dex = 9, int = 3, str = 22, wis = 11 }
      , ac.value = { kind = "literal", value = 12 }
      , actions =
        [ S.executable
            { procedureOrdinal = 1
            , procedure =
                S.multiattack
                  { name = "Multiattack"
                  , dispatches =
                    { first =
                      { procedureOrdinal = 2
                      , count = { kind = "literal", value = +2 }
                      }
                    , rest = [] : List S.Dispatch
                    }
                  }
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.meleeAttack
                  { name = "Gore"
                  , attackAbility = "str"
                  , attackBonus = +8
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 8
                          , flat = Some +6
                          , static = 15
                          }
                    , rest =
                      [ S.straightMovementRider
                          { minimumMovementFeet = 20
                          , maxCreatureSize = "huge"
                          , condition = "prone"
                          , extraDamage = None S.DamageInput
                          }
                      ]
                    }
                  }
            }
        ]
      , alignment = "unaligned"
      , communication.kind = "none"
      , creatureType = "beast"
      , hp = { kind = "literal", value = 76 }
      , initiative = { modifier = -1, score = 9 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +6 }
        , { ability = "dex", modifier = -1 }
        , { ability = "con", modifier = +3 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -2 }
        ]
      , size = "huge"
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      , bonusActions =
        [ S.textOnly
            { procedureOrdinal = 1
            , name = "Trample"
            , description =
                "*Dexterity Saving Throw:* DC 16, one creature within 5 feet that has the Prone condition. *Failure:* 17 (2d10 + 6) Bludgeoning damage. *Success:* Half damage."
            , reason = "unsupported_action_shape"
            }
        ]
      }
    }
