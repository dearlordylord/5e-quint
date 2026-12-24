let T = ./_stat_block_types.dhall
in { challengeRating = 6
, id = "stat_block_wyvern"
, kind = "statBlock"
, name = "Wyvern"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:19254-19324" }
, statBlock =
  { abilityScores = { cha = 6, con = 16, dex = 10, int = 5, str = 19, wis = 12 }
  , ac.value = { kind = "literal", value = 14 }
  , actions = [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] } } }, T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +7, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 8, flat = Some +4, static = 13 }, rest = [] : List T.Effect } } }, T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Sting", attackAbility = "str", attackBonus = +7, reachFeet = 10, onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 6, flat = Some +4, static = 11 }, rest = [ T.damage { damageType = "poison", dice = 7, dieSize = 6, flat = None Integer, static = 24 }, T.applyCondition { condition = "poisoned", expiresAt = T.sourceNextTurnStart } ] } } } ]
  , alignment = "unaligned"
  , communication.kind = "none"
  , creatureType = "dragon"
  , hp = { kind = "literal", value = 127 }
  , initiative = { modifier = 0, score = 10 }
  , passivePerception = 14
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -2 }
    , { ability = "con", modifier = +3 }
    , { ability = "dex", modifier = +0 }
    , { ability = "int", modifier = -3 }
    , { ability = "str", modifier = +4 }
    , { ability = "wis", modifier = +1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 120 } ]
  , size = "large"
  , skillModifiers = [ { modifier = 4, skill = "perception" } ]
  , speeds =
    [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
    , { feet = { kind = "literal", value = 80 }, kind = "fly" }
    ]
  }
}
