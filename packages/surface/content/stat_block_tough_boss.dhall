let T = ./_stat_block_types.dhall

in  { challengeRating = 4
    , id = "stat_block_tough_boss"
    , kind = "statBlock"
    , name = "Tough Boss"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:17019-17095" }
    , statBlock =
      { abilityScores =
        { cha = 11, con = 16, dex = 14, int = 11, str = 17, wis = 10 }
      , ac.value = { kind = "literal", value = 16 }
      , actions =
        [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
        , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Warhammer", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 2, dieSize = 8, flat = Some +3, static = 12 }, rest = [ T.pushTarget { distance = T.upToFeet 10, maxCreatureSize = Some "large" } ] } } }
        , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Heavy Crossbow", attackAbility = "dex", attackBonus = +4, rangeFeet = { normal = 100, long = 400 }, ammunition = Some "bolt", onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 10, flat = Some +2, static = 13 }, rest = [] : List T.Effect } } }
        ]
      , alignment = { morality = "neutral", order = "neutral" }
      , communication =
        { kind = "spoken_and_understood"
        , languages =
          { additionalLanguages = 1
          , kind = "named_plus_other_languages"
          , languages = [ "Common" ]
          }
        }
      , creatureType = "humanoid"
      , gear =
        [ { item = "Chain Mail", quantity = 1 }
        , { item = "Heavy Crossbow", quantity = 1 }
        , { item = "Warhammer", quantity = 1 }
        ]
      , hp = { kind = "literal", value = 82 }
      , initiative = { modifier = 2, score = 12 }
      , passivePerception = 10
      , savingThrowModifiers =
        [ { ability = "cha", modifier = 2 }
        , { ability = "con", modifier = 5 }
        , { ability = "dex", modifier = 2 }
        , { ability = "int", modifier = 0 }
        , { ability = "str", modifier = 5 }
        , { ability = "wis", modifier = 0 }
        ]
      , size = { kind = "alternatives", options = [ "medium", "small" ] }
      , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
      , traits =
        [ { description =
              "The tough has Advantage on an attack roll against a creature if at least one of the tough's allies is within 5 feet of the creature and the ally doesn't have the Incapacitated condition."
          , name = "Pack Tactics"
          , effect.kind =
              "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target"
          }
        ]
      }
    }
