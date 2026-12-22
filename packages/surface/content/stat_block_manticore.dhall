let T = ./_stat_block_types.dhall

in  { challengeRating = 3
    , id = "stat_block_manticore"
    , kind = "statBlock"
    , name = "Manticore"
    , provenance =
      { kind = "srd-5.2.1", section = "monsters-A-Z.md:10998-11067" }
    , statBlock =
      { abilityScores =
        { str = 17, dex = 16, con = 17, int = 7, wis = 12, cha = 8 }
      , ac.value = { kind = "literal", value = 14 }
      , actions =
        [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +3 } }, rest = [] : List T.DispatchChoice } } }
        , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Rend", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 1, dieSize = 8, flat = Some +3, static = 7 }, rest = [] : List T.Effect } } }
        , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Tail Spike", attackAbility = "dex", attackBonus = +5, rangeFeet = { normal = 100, long = 200 }, ammunition = None Text, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 8, flat = Some +3, static = 7 }, rest = [] : List T.Effect } } }
        ]
      , alignment = { order = "lawful", morality = "evil" }
      , communication =
        { kind = "spoken_and_understood"
        , languages = { kind = "named", languages = [ "Common" ] }
        }
      , creatureType = "monstrosity"
      , hp = { kind = "literal", value = 68 }
      , initiative = { modifier = +3, score = 13 }
      , passivePerception = 11
      , savingThrowModifiers =
        [ { ability = "cha", modifier = -1 }
        , { ability = "con", modifier = +3 }
        , { ability = "dex", modifier = +3 }
        , { ability = "int", modifier = -2 }
        , { ability = "str", modifier = +3 }
        , { ability = "wis", modifier = +1 }
        ]
      , senses =
        [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
      , size = "large"
      , speeds =
        [ { kind = "walk"
          , feet = { kind = "literal", value = 30 }
          , hover = None Bool
          }
        , { kind = "fly"
          , feet = { kind = "literal", value = 50 }
          , hover = None Bool
          }
        ]
      }
    }
