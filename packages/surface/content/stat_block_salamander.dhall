let T = ./_stat_block_types.dhall
in
{ challengeRating = 5
, id = "stat_block_salamander"
, kind = "statBlock"
, name = "Salamander"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:14577-14654" }
, statBlock =
  { abilityScores =
    { cha = 12, con = 15, dex = 14, int = 11, str = 18, wis = 10 }
  , ac.value = { kind = "literal", value = 15 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The salamander makes two Flame Spear attacks. It can replace one attack with a use of Constrict.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeOrRangedAttack { name = "Flame Spear", attackAbility = "str", attackBonus = +7, reachFeet = 5, rangeFeet = { normal = 20, long = 60 }, thrownWeapon = Some (T.thrownAndReturnsTo "hand"), onHit = { first = T.damage { damageType = "piercing", dice = 2, dieSize = 8, flat = Some +4, static = 13 }, rest = [ T.damage { damageType = "fire", dice = 2, dieSize = 6, flat = None Integer, static = 7 } ] } } }
    , T.textOnly { procedureOrdinal = 3, name = "Constrict", description = "Strength Saving Throw: DC 15, one Large or smaller creature the salamander can see within 10 feet. Failure: 11 (2d6 + 4) Bludgeoning damage plus 7 (2d6) Fire damage. The target has the Grappled condition (escape DC 14), and it has the Restrained condition until the grapple ends.", reason = "unsupported_action_shape" }
    ]
  , alignment = { morality = "evil", order = "neutral" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Primordial (Ignan)" ] }
    }
  , creatureType = "elemental"
  , hp = { kind = "literal", value = 90 }
  , immunities.damageTypes = [ "fire" ]
  , initiative = { modifier = 2, score = 12 }
  , passivePerception = 10
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 1 }
    , { ability = "con", modifier = 2 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 0 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , speeds =
    [ { feet = { kind = "literal", value = 30 }, kind = "walk" }
    , { feet = { kind = "literal", value = 30 }, kind = "climb" }
    ]
  , traits =
    [ { description =
          "At the end of each of the salamander's turns, each creature of the salamander's choice in a 5-foot Emanation originating from the salamander takes 7 (2d6) Fire damage."
      , name = "Fire Aura"
      }
    ]
  , vulnerabilities = { damageTypes = [ "cold" ], kind = "fixed" }
  }
}
