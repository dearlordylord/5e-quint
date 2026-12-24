let S = ./_stat_block_types.dhall

in  { challengeRating = 0.5
, id = "stat_block_warhorse_skeleton"
, kind = "statBlock"
, name = "Warhorse Skeleton"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15569-15636" }
, statBlock =
  { abilityScores = { cha = 5, con = 15, dex = 12, int = 2, str = 18, wis = 8 }
  , ac.value = { kind = "literal", value = 13 }
  , actions =
    [ S.executable { procedureOrdinal = 1, procedure = S.meleeAttack { name = "Hooves", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = S.damage { damageType = "bludgeoning", dice = 1, dieSize = 6, flat = Some +4, static = 7 }, rest = [ S.straightMovementRider { minimumMovementFeet = 20, maxCreatureSize = "large", condition = "prone", extraDamage = None S.DamageInput } ] } } }
    ]
  , alignment = { morality = "evil", order = "lawful" }
  , communication.kind = "none"
  , creatureType = "undead"
  , hp = { kind = "literal", value = 22 }
  , immunities =
    { conditions = [ "exhaustion", "poisoned" ], damageTypes = [ "poison" ] }
  , initiative = { modifier = 1, score = 11 }
  , passivePerception = 9
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -3 }
    , { ability = "con", modifier = +2 }
    , { ability = "dex", modifier = +1 }
    , { ability = "int", modifier = -4 }
    , { ability = "str", modifier = +4 }
    , { ability = "wis", modifier = -1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , speeds = [ { feet = { kind = "literal", value = 60 }, kind = "walk" } ]
  , vulnerabilities = { damageTypes = [ "bludgeoning" ], kind = "fixed" }
  }
}
