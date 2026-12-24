let T = ./_stat_block_types.dhall

in  { challengeRating = 2
    , id = "stat_block_merrow"
    , kind = "statBlock"
    , name = "Merrow"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:11641-11718" }
    , statBlock =
      { abilityScores =
        { str = 18, dex = 15, con = 15, int = 8, wis = 10, cha = 9 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [ 4 ] }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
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
                          , dice = 1
                          , dieSize = 4
                          , flat = Some +4
                          , static = 6
                          }
                    , rest =
                      [ T.applyCondition
                          { condition = "poisoned"
                          , expiresAt = T.sourceNextTurnEnd
                          }
                      ] : List T.Effect
                    }
                  }
            }
        , T.executable
            { procedureOrdinal = 3
            , procedure =
                T.meleeAttack
                  { name = "Claw"
                  , attackAbility = "str"
                  , attackBonus = +6
                  , reachFeet = 5
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "slashing"
                          , dice = 2
                          , dieSize = 4
                          , flat = Some +4
                          , static = 9
                          }
                    , rest = [] : List T.Effect
                    }
                  }
            }
        , T.executable { procedureOrdinal = 4, procedure = T.meleeOrRangedAttack { name = "Harpoon", attackAbility = "str", attackBonus = +6, reachFeet = 5, rangeFeet = { normal = 20, long = 60 }, thrownWeapon = None T.ThrownWeapon, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 6, flat = Some +4, static = 11 }, rest = [ T.pullTarget { distance = T.upToFeet 15, maxCreatureSize = Some "large" } ] } } }
        ]
      , traits =
        [ T.trait
            { name = "Amphibious"
            , description = "The merrow can breathe air and water."
            , effectKind = None Text
            }
        ]
      , alignment = { order = "chaotic", morality = "evil" }
      , communication =
        { kind = "spoken_and_understood"
        , languages =
          { kind = "named", languages = [ "Abyssal", "Primordial (Aquan)" ] }
        }
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 45 }
      , initiative = { modifier = +2, score = 12 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -1 }
        , { ability = "con", modifier = +2 }
        , { ability = "dex", modifier = +2 }
        , { ability = "int", modifier = -1 }
        , { ability = "str", modifier = +4 }
        , { ability = "wis", modifier = +0 }
        ]
      , senses =
        [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
      , size = "large"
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
