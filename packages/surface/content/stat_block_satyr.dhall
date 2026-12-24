let T = ./_stat_block_types.dhall

in  { challengeRating = 0.5
    , id = "stat_block_satyr"
    , kind = "statBlock"
    , name = "Satyr"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:14658-14732" }
    , statBlock =
      { abilityScores =
        { cha = 14, con = 11, dex = 16, int = 12, str = 12, wis = 10 }
      , ac.value = { kind = "literal", value = 13 }
      , actions =
        [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Hooves", attackAbility = "dex", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 4, flat = Some +3, static = 5 }, rest = [ T.pushTarget { distance = T.upToFeet 10, maxCreatureSize = Some "medium" } ] } } }
        , T.textOnly { procedureOrdinal = 2, name = "Mockery", description = "Wisdom Saving Throw: DC 12, one creature the satyr can see within 90 feet. Failure: 5 (1d6 + 2) Psychic damage.", reason = "unsupported_action_shape" }
        ]
      , alignment = { morality = "neutral", order = "chaotic" }
      , communication =
        { kind = "spoken_and_understood"
        , languages =
          { kind = "named", languages = [ "Common", "Elvish", "Sylvan" ] }
        }
      , creatureType = "fey"
      , hp = { kind = "literal", value = 31 }
      , initiative = { modifier = 3, score = 13 }
      , passivePerception = 12
      , savingThrowModifiers =
        [ { ability = "cha", modifier = 2 }
        , { ability = "con", modifier = 0 }
        , { ability = "dex", modifier = 3 }
        , { ability = "int", modifier = 1 }
        , { ability = "str", modifier = 1 }
        , { ability = "wis", modifier = 0 }
        ]
      , size = "medium"
      , skillModifiers =
        [ { modifier = 2, skill = "perception" }
        , { modifier = 6, skill = "performance" }
        , { modifier = 5, skill = "stealth" }
        ]
      , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
      , traits =
        [ T.trait
                { name = "Magic Resistance"
                , description =
                    "The satyr has Advantage on saving throws against spells and other magical effects."
                , effectKind = Some
                    "saving_throw_advantage_against_spell_or_other_magical_effect"
                }
        ]
      }
    }
