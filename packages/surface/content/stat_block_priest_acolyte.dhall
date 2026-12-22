let T = ./_stat_block_types.dhall
in
{ challengeRating = 0.25
, id = "stat_block_priest_acolyte"
, kind = "statBlock"
, name = "Priest Acolyte"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:13314-13392" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 12, dex = 10, int = 10, str = 14, wis = 14 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.meleeAttack { name = "Mace", attackAbility = "str", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 6, flat = Some +2, static = 5 }, rest = [ T.damage { damageType = "radiant", dice = 1, dieSize = 4, flat = None Integer, static = 2 } ] } } }
    , T.executable { procedureOrdinal = 2, procedure = T.rangedAttack { name = "Radiant Flame", attackAbility = "wis", attackBonus = +4, rangeFeet = { normal = 60, long = 60 }, ammunition = None Text, onHit = { first = T.damage { damageType = "radiant", dice = 2, dieSize = 6, flat = None Integer, static = 7 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.spellcasting { name = "Spellcasting", ability = "wis", spellSaveDc = None { kind : Text, dc : Natural }, spellAttackBonus = None { kind : Text, value : Integer }, components = T.spellDefinitionComponents, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "light", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "thaumaturgy", count = None Natural, castAtLevel = None Natural } ] } }, rest = [] : List T.Group } } }
    ]
  , alignment = { morality = "neutral", order = "neutral" }
  , bonusActions =
    [ { description =
          "The priest casts Bless, Healing Word, or Sanctuary, using the same spellcasting ability as Spellcasting."
      , kind = "textOnly"
      , name = "Divine Aid"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 1 ] }
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Common" ] }
    }
  , creatureType = "humanoid"
  , creatureTypeTags = [ "cleric" ]
  , gear =
    [ { item = "Chain Shirt", quantity = 1 }
    , { item = "Holy Symbol", quantity = 1 }
    , { item = "Mace", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 11 }
  , initiative = { modifier = 0, score = 10 }
  , passivePerception = 12
  , resources =
    [ { limit = { kind = "daily", uses = 1 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 0 }
    , { ability = "con", modifier = 1 }
    , { ability = "dex", modifier = 0 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 2 }
    , { ability = "wis", modifier = 2 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 4, skill = "medicine" }
    , { modifier = 2, skill = "religion" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  }
}
