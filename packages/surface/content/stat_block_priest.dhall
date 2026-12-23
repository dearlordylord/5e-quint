let T = ./_stat_block_types.dhall
in
{ challengeRating = 2
, id = "stat_block_priest"
, kind = "statBlock"
, name = "Priest"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:13394-13475" }
, statBlock =
  { abilityScores =
    { cha = 13, con = 12, dex = 10, int = 13, str = 16, wis = 16 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Mace", attackAbility = "str", attackBonus = +5, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 1, dieSize = 6, flat = Some +3, static = 6 }, rest = [ T.damage { damageType = "radiant", dice = 2, dieSize = 4, flat = None Integer, static = 5 } ] } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Radiant Flame", attackAbility = "wis", attackBonus = +5, rangeFeet = { normal = 60, long = 60 }, ammunition = None Text, onHit = { first = T.damage { damageType = "radiant", dice = 2, dieSize = 10, flat = None Integer, static = 11 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting { name = "Spellcasting", ability = "wis", spellSaveDc = Some { kind = "fixed", dc = 13 }, spellAttackBonus = None { kind : Text, value : Integer }, components = T.spellDefinitionComponents, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "light", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "thaumaturgy", count = None Natural, castAtLevel = None Natural } ] } }, rest = [ T.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "spirit_guardians", count = None Natural, castAtLevel = None Natural }, rest = [] : List T.SpellRef } } ] } } }
    ]
  , alignment = { morality = "neutral", order = "neutral" }
  , bonusActions =
    [ { description =
          "The priest casts Bless, Dispel Magic, Healing Word, or Lesser Restoration, using the same spellcasting ability as Spellcasting."
      , kind = "textOnly"
      , name = "Divine Aid"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 2 ] }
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
  , creatureTypeTags = [ "cleric" ]
  , gear =
    [ { item = "Chain Shirt", quantity = 1 }
    , { item = "Holy Symbol", quantity = 1 }
    , { item = "Mace", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 38 }
  , initiative = { modifier = 0, score = 10 }
  , passivePerception = 15
  , resources =
    [ { limit = { kind = "daily", uses = 1 }
      , ordinal = 1
      , ownership = "shared"
      }
    , { limit = { kind = "daily", uses = 3 }
      , ordinal = 2
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 1 }
    , { ability = "con", modifier = 1 }
    , { ability = "dex", modifier = 0 }
    , { ability = "int", modifier = 1 }
    , { ability = "str", modifier = 3 }
    , { ability = "wis", modifier = 3 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 7, skill = "medicine" }
    , { modifier = 5, skill = "perception" }
    , { modifier = 5, skill = "religion" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  }
}
