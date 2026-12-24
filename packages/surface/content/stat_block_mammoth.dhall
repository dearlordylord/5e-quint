let S = ./_stat_block_types.dhall

in  { challengeRating = 6
    , id = "stat_block_mammoth"
    , kind = "statBlock"
    , name = "Mammoth"
    , provenance = { kind = "srd-5.2.1", section = "animals.md:4436-4509" }
    , statBlock =
      { abilityScores =
        { cha = 6, con = 21, dex = 9, int = 3, str = 24, wis = 11 }
      , ac.value = { kind = "literal", value = 13 }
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
                  , attackBonus = +10
                  , reachFeet = 10
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "piercing"
                          , dice = 2
                          , dieSize = 10
                          , flat = Some +7
                          , static = 18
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
      , hp = { kind = "literal", value = 126 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "str", modifier = +10 }
        , { ability = "dex", modifier = -1 }
        , { ability = "con", modifier = +8 }
        , { ability = "int", modifier = -4 }
        , { ability = "wis", modifier = +0 }
        , { ability = "cha", modifier = -2 }
        ]
      , size = "huge"
      , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
      , bonusActions =
        [ S.textOnly
            { procedureOrdinal = 1
            , name = "Trample"
            , description =
                "*Dexterity Saving Throw:* DC 18, one creature within 5 feet that has the Prone condition. *Failure:* 29 (4d10 + 7) Bludgeoning damage. *Success:* Half damage."
            , reason = "unsupported_action_shape"
            }
        ]
      }
    }
