let T = ./_stat_block_types.dhall

in  { challengeRating = 20
    , id = "stat_block_pit_fiend"
    , kind = "statBlock"
    , name = "Pit Fiend"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:13126-13214" }
    , statBlock =
      { abilityScores =
        { cha = 24, con = 24, dex = 14, int = 22, str = 26, wis = 18 }
      , ac.value = { kind = "literal", value = 21 }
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
                      , { procedureOrdinal = 4
                        , count = { kind = "literal", value = +1 }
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
                  , attackBonus = +14
                  , reachFeet = 10
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "piercing"
                          , dice = 3
                          , dieSize = 6
                          , flat = Some +8
                          , static = 18
                          }
                    , rest =
                      [ T.targetSavingThrow
                          { ability = "con"
                          , dc = 21
                          , unaffectedCreatureTypes = None (List Text)
                          , elvesAreUnaffected = None Bool
                          , onFail =
                              T.conditionUntilEndTurnSave
                                { condition = "poisoned"
                                , duration = { unit = "minute", amount = 1 }
                                , turnStartDamage =
                                  { damageType = "poison"
                                  , dice = 6
                                  , dieSize = 6
                                  , static = 21
                                  }
                                }
                          , onFailByFiveOrMore = None T.SavingThrowFailure
                          }
                      ]
                    }
                  }
            }
        , T.executable
            { procedureOrdinal = 3
            , procedure =
                T.meleeAttack
                  { name = "Devilish Claw"
                  , attackAbility = "str"
                  , attackBonus = +14
                  , reachFeet = 10
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "necrotic"
                          , dice = 4
                          , dieSize = 8
                          , flat = Some +8
                          , static = 26
                          }
                    , rest = [] : List T.Effect
                    }
                  }
            }
        , T.executable
            { procedureOrdinal = 4
            , procedure =
                T.meleeAttack
                  { name = "Fiery Mace"
                  , attackAbility = "str"
                  , attackBonus = +14
                  , reachFeet = 10
                  , onHit =
                    { first =
                        T.damage
                          { damageType = "force"
                          , dice = 4
                          , dieSize = 6
                          , flat = Some +8
                          , static = 22
                          }
                    , rest =
                      [ T.damage
                          { damageType = "fire"
                          , dice = 6
                          , dieSize = 6
                          , flat = None Integer
                          , static = 21
                          }
                      ]
                    }
                  }
            }
        , T.resourceTextOnly
            { procedureOrdinal = 5
            , name = "Hellfire Spellcasting"
            , description =
                "The pit fiend casts Fireball (level 5 version) twice, requiring no Material components and using Charisma as the spellcasting ability (spell save DC 21). It can replace one Fireball with Hold Monster (level 7 version) or Wall of Fire."
            , reason = "unsupported_procedure_family"
            , resourceOrdinals = { first = 1, rest = [] : List Natural }
            }
        ]
      , alignment = { morality = "evil", order = "lawful" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Infernal" ] }
        , telepathy.rangeFeet = 120
        }
      , creatureType = "fiend"
      , creatureTypeTags = [ "devil" ]
      , hp = { kind = "literal", value = 337 }
      , immunities =
        { conditions = [ "poisoned" ], damageTypes = [ "fire", "poison" ] }
      , initiative = { modifier = 14, score = 24 }
      , passivePerception = 20
      , resistances = { damageTypes = [ "cold" ], kind = "fixed" }
      , resources =
        [ { limit = { kind = "recharge", minimumRoll = 4 }
          , ordinal = 1
          , ownership = "shared"
          }
        ]
      , savingThrowModifiers =
        [ { ability = "cha", modifier = 7 }
        , { ability = "con", modifier = 7 }
        , { ability = "dex", modifier = 8 }
        , { ability = "int", modifier = 6 }
        , { ability = "str", modifier = 8 }
        , { ability = "wis", modifier = 10 }
        ]
      , senses = [ { kind = "truesight", rangeFeet = 120 } ]
      , size = "large"
      , skillModifiers =
        [ { modifier = 10, skill = "perception" }
        , { modifier = 19, skill = "persuasion" }
        ]
      , speeds =
        [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
        , { feet = { kind = "literal", value = 60 }, kind = "fly" }
        ]
  , traits =
    [ T.trait
          { name = "Diabolical Restoration"
          , description =
              "If the pit fiend dies outside the Nine Hells, its body disappears in sulfurous smoke, and it gains a new body instantly, reviving with all its Hit Points somewhere in the Nine Hells."
          , effectKind = None Text
          }
    , T.trait
          { name = "Fear Aura"
          , description =
              "The pit fiend emanates an aura in a 20-foot Emanation while it doesn't have the Incapacitated condition. Wisdom Saving Throw: DC 21, any enemy that starts its turn in the aura. Failure: The target has the Frightened condition until the start of its next turn. Success: The target is immune to this pit fiend's aura for 24 hours."
          , effectKind = None Text
          }
    , T.succeedOnFailedSave
          { name = "Legendary Resistance (4/Day)"
          , description =
              "If the pit fiend fails a saving throw, it can choose to succeed instead."
          , uses = T.fixedUses { uses = 4 }
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The pit fiend has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
      }
    }
