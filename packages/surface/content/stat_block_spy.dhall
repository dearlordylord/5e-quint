let T = ./_stat_block_types.dhall
in
{ challengeRating = 1
, id = "stat_block_spy"
, kind = "statBlock"
, name = "Spy"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16338-16413" }
, statBlock =
  { abilityScores =
    { cha = 16, con = 10, dex = 15, int = 12, str = 10, wis = 14 }
  , ac.value = { kind = "literal", value = 12 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Shortsword", attackAbility = "dex", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 6, flat = Some +2, static = 5 }, rest = [ T.damage { damageType = "poison", dice = 2, dieSize = 6, flat = None Integer, static = 7 } ] } } }
    , T.executable { procedureOrdinal = 2, procedure = T.rangedAttack { name = "Hand Crossbow", attackAbility = "dex", attackBonus = +4, rangeFeet = { normal = 30, long = 120 }, ammunition = Some "bolt", onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 6, flat = Some +2, static = 5 }, rest = [ T.damage { damageType = "poison", dice = 2, dieSize = 6, flat = None Integer, static = 7 } ] } } }
    ]
  , alignment = { morality = "neutral", order = "neutral" }
  , bonusActions =
    [ { kind = "executable"
      , procedure =
        { kind = "action_option"
        , name = "Cunning Action"
        , options = [ "dash", "disengage", "hide" ]
        }
      , procedureOrdinal = 1
      , resourceRefs.kind = "none"
      }
    ]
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
    [ { item = "Hand Crossbow", quantity = 1 }
    , { item = "Shortsword", quantity = 1 }
    , { item = "Thieves' Tools", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 27 }
  , initiative = { modifier = 4, score = 14 }
  , passivePerception = 16
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 3 }
    , { ability = "con", modifier = 0 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 1 }
    , { ability = "str", modifier = 0 }
    , { ability = "wis", modifier = 2 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 5, skill = "deception" }
    , { modifier = 4, skill = "insight" }
    , { modifier = 5, skill = "investigation" }
    , { modifier = 6, skill = "perception" }
    , { modifier = 4, skill = "sleight_of_hand" }
    , { modifier = 6, skill = "stealth" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
    , { feet = { kind = "literal", value = 30 }, kind = "climb" }
    ]
  }
}
