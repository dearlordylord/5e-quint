let T = ./_stat_block_types.dhall
in
{ challengeRating = 8
, id = "stat_block_spirit_naga"
, kind = "statBlock"
, name = "Spirit Naga"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16178-16258" }
, statBlock =
  { abilityScores =
    { cha = 16, con = 14, dex = 17, int = 16, str = 18, wis = 15 }
  , ac.value = { kind = "literal", value = 17 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +3 } }, rest = [] : List T.DispatchChoice } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +7, reachFeet = 10, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 6, flat = Some +4, static = 7 }, rest = [ T.damage { damageType = "poison", dice = 4, dieSize = 6, flat = None Integer, static = 14 } ] } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Necrotic Ray", attackAbility = "dex", attackBonus = +6, rangeFeet = { normal = 60, long = 60 }, ammunition = None Text, onHit = { first = T.damage { damageType = "necrotic", dice = 6, dieSize = 6, flat = None Integer, static = 21 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting { name = "Spellcasting", ability = "int", spellSaveDc = Some { kind = "fixed", dc = 14 }, spellAttackBonus = None { kind : Text, value : Integer }, components = Some { v = True, s = False, m = False }, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_magic", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "mage_hand", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "minor_illusion", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "water_breathing", count = None Natural, castAtLevel = None Natural } ] } }, rest = [ T.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "detect_thoughts", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "dimension_door", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "hold_person", count = None Natural, castAtLevel = Some 3 }, T.spellRef { spellId = "lightning_bolt", count = None Natural, castAtLevel = Some 4 } ] } } ] } } }
    ]
  , alignment = { morality = "evil", order = "chaotic" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Abyssal", "Common" ] }
    }
  , creatureType = "fiend"
  , hp = { kind = "literal", value = 135 }
  , immunities =
    { conditions = [ "charmed", "poisoned" ], damageTypes = [ "poison" ] }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 12
  , resources =
    [ { limit = { kind = "daily", uses = 2 }, ordinal = 1, ownership = "each" }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 6 }
    , { ability = "con", modifier = 5 }
    , { ability = "dex", modifier = 6 }
    , { ability = "int", modifier = 3 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 5 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
  , traits =
    [ { description =
          "If it dies, the naga returns to life in 1d6 days and regains all its Hit Points. Only a Wish spell can prevent this trait from functioning."
      , name = "Fiendish Restoration"
      }
    ]
  }
}
