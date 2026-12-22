let T = ./_stat_block_types.dhall
in  { challengeRating = 0.5
, id = "stat_block_scout"
, kind = "statBlock"
, name = "Scout"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:14736-14807" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 12, dex = 14, int = 11, str = 11, wis = 13 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Shortsword", attackAbility = "dex", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 6, flat = Some +2, static = 5 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Longbow", attackAbility = "dex", attackBonus = +4, rangeFeet = { normal = 150, long = 600 }, ammunition = Some "arrow", onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 8, flat = Some +2, static = 6 }, rest = [] : List T.Effect } } }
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
    [ { item = "Leather Armor", quantity = 1 }
    , { item = "Longbow", quantity = 1 }
    , { item = "Shortsword", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 16 }
  , initiative = { modifier = 2, score = 12 }
  , passivePerception = 15
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 0 }
    , { ability = "con", modifier = 1 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 0 }
    , { ability = "wis", modifier = 1 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 4, skill = "nature" }
    , { modifier = 5, skill = "perception" }
    , { modifier = 6, skill = "stealth" }
    , { modifier = 5, skill = "survival" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  }
}
