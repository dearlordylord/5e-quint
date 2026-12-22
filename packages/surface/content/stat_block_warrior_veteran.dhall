let T = ./_stat_block_types.dhall
in  { challengeRating = 3
, id = "stat_block_warrior_veteran"
, kind = "statBlock"
, name = "Warrior Veteran"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:17901-17978" }
, statBlock =
  { abilityScores =
    { cha = 10, con = 14, dex = 13, int = 10, str = 16, wis = 11 }
  , ac.value = { kind = "literal", value = 17 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Greatsword", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 6, flat = Some +3, static = 10 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Heavy Crossbow", attackAbility = "dex", attackBonus = +3, rangeFeet = { normal = 100, long = 400 }, ammunition = Some "bolt", onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 10, flat = Some +1, static = 12 }, rest = [] : List T.Effect } } }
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
    [ { item = "Greatsword", quantity = 1 }
    , { item = "Heavy Crossbow", quantity = 1 }
    , { item = "Splint Armor", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 65 }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 12
  , reactions =
    [ { description =
          "Trigger: The warrior is hit by a melee attack roll while holding a weapon. Response: The warrior adds 2 to its AC against that attack, possibly causing it to miss."
      , kind = "textOnly"
      , name = "Parry"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 0 }
    , { ability = "con", modifier = 2 }
    , { ability = "dex", modifier = 1 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 3 }
    , { ability = "wis", modifier = 0 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 5, skill = "athletics" }
    , { modifier = 2, skill = "perception" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  }
}
