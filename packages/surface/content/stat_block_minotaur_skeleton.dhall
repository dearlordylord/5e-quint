let S = ./_stat_block_types.dhall

in  { challengeRating = 2
, id = "stat_block_minotaur_skeleton"
, kind = "statBlock"
, name = "Minotaur Skeleton"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15638-15707" }
, statBlock =
  { abilityScores = { cha = 5, con = 15, dex = 11, int = 6, str = 18, wis = 8 }
  , ac.value = { kind = "literal", value = 12 }
  , actions =
    [ S.executable { procedureOrdinal = 1, procedure = S.meleeAttack { name = "Gore", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = S.damage { damageType = "piercing", dice = 2, dieSize = 6, flat = Some +4, static = 11 }, rest = [ S.straightMovementRider { minimumMovementFeet = 20, maxCreatureSize = "large", condition = "prone", extraDamage = Some { damageType = "piercing", dice = 2, dieSize = 8, flat = None Integer, static = 9 } } ] } } }
    , S.executable { procedureOrdinal = 2, procedure = S.meleeAttack { name = "Slam", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = S.damage { damageType = "bludgeoning", dice = 2, dieSize = 10, flat = Some +4, static = 15 }, rest = [] : List S.Effect } } }
    ]
  , alignment = { morality = "evil", order = "lawful" }
  , communication =
    { kind = "understood_but_cannot_speak"
    , languages = { kind = "named", languages = [ "Abyssal" ] }
    }
  , creatureType = "undead"
  , hp = { kind = "literal", value = 45 }
  , immunities =
    { conditions = [ "exhaustion", "poisoned" ], damageTypes = [ "poison" ] }
  , initiative = { modifier = 0, score = 10 }
  , passivePerception = 9
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -3 }
    , { ability = "con", modifier = +2 }
    , { ability = "dex", modifier = +0 }
    , { ability = "int", modifier = -2 }
    , { ability = "str", modifier = +4 }
    , { ability = "wis", modifier = -1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
  , vulnerabilities = { damageTypes = [ "bludgeoning" ], kind = "fixed" }
  }
}
