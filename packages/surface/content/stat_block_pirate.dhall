let T = ./_stat_block_types.dhall
in
{ challengeRating = 1
, id = "stat_block_pirate"
, kind = "statBlock"
, name = "Pirate"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:12967-13037" }
, statBlock =
  { abilityScores =
    { cha = 14, con = 12, dex = 16, int = 8, str = 10, wis = 12 }
  , ac.value = { kind = "literal", value = 14 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The pirate makes two Dagger attacks. It can replace one attack with a use of Enthralling Panache.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeOrRangedAttack { name = "Dagger", attackAbility = "dex", attackBonus = +5, reachFeet = 5, rangeFeet = { normal = 20, long = 60 }, thrownWeapon = Some (T.thrownFromGear { gearOrdinal = 1 }), onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 4, flat = Some +3, static = 5 }, rest = [] : List T.Effect } } }
    , T.textOnly { procedureOrdinal = 3, name = "Enthralling Panache", description = "Wisdom Saving Throw: DC 12, one creature the pirate can see within 30 feet. Failure: The target has the Charmed condition until the start of the pirate's next turn.", reason = "unsupported_action_shape" }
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
    [ { item = "Dagger", quantity = 6 }
    , { item = "Leather Armor", quantity = 1 }
    ]
  , hp = { kind = "literal", value = 33 }
  , initiative = { modifier = 5, score = 15 }
  , passivePerception = 11
  , savingThrowModifiers =
    [ { ability = "str", modifier = +0 }
    , { ability = "dex", modifier = +5 }
    , { ability = "con", modifier = +1 }
    , { ability = "int", modifier = -1 }
    , { ability = "wis", modifier = +1 }
    , { ability = "cha", modifier = +4 }
    ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  }
}
