let T = ./_stat_block_types.dhall
in { challengeRating = 13
, id = "stat_block_storm_giant"
, kind = "statBlock"
, name = "Storm Giant"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16655-16739" }
, statBlock =
  { abilityScores =
    { cha = 18, con = 20, dex = 14, int = 16, str = 29, wis = 20 }
  , ac.value = { kind = "literal", value = 16 }
  , actions = [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }, T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Storm Sword", attackAbility = "str", attackBonus = +14, reachFeet = 10, onHit = { first = T.damage { damageType = "slashing", dice = 4, dieSize = 6, flat = Some +9, static = 23 }, rest = [ T.damage { damageType = "lightning", dice = 3, dieSize = 8, flat = None Integer, static = 13 } ] } } }, T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Thunderbolt", attackAbility = "str", attackBonus = +14, rangeFeet = { normal = 500, long = 500 }, ammunition = None Text, onHit = { first = T.damage { damageType = "lightning", dice = 2, dieSize = 12, flat = Some +9, static = 22 }, rest = [ T.applyCondition { condition = "blinded", expiresAt = T.sourceNextTurnStart }, T.applyCondition { condition = "deafened", expiresAt = T.sourceNextTurnStart } ] } } }, T.resourceTextOnly { procedureOrdinal = 4, name = "Lightning Storm", description = "Dexterity Saving Throw: DC 18, each creature in a 10-foot-radius, 40-foot-high Cylinder originating from a point the giant can see within 500 feet. Failure: 55 (10d10) Lightning damage. Success: Half damage.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }, T.executable { procedureOrdinal = 5, procedure = T.spellcasting { name = "Spellcasting", ability = "wis", components = T.noMaterialComponents, spellSaveDc = Some { kind = "fixed", dc = 18 }, spellAttackBonus = None { kind : Text, value : Integer }, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_magic", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "light", count = None Natural, castAtLevel = None Natural } ] } }, rest = [ T.limited { resourceOrdinals = { first = 2, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "control_weather", count = None Natural, castAtLevel = None Natural }, rest = [] : List T.SpellRef } } ] } } } ]
  , alignment = { morality = "good", order = "chaotic" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Common", "Giant" ] }
    }
  , creatureType = "giant"
  , hp = { kind = "literal", value = 230 }
  , immunities.damageTypes = [ "lightning", "thunder" ]
  , initiative = { modifier = 7, score = 17 }
  , passivePerception = 20
  , resistances = { damageTypes = [ "cold" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = Some 5, uses = None Natural }
      , ordinal = 1
      , ownership = "shared"
      }
    , { limit = { kind = "daily", minimumRoll = None Natural, uses = Some 1 }
      , ordinal = 2
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 9 }
    , { ability = "con", modifier = 10 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 3 }
    , { ability = "str", modifier = 14 }
    , { ability = "wis", modifier = 10 }
    ]
  , senses =
    [ { kind = "darkvision", rangeFeet = 120 }
    , { kind = "truesight", rangeFeet = 30 }
    ]
  , size = "huge"
  , skillModifiers =
    [ { modifier = 8, skill = "arcana" }
    , { modifier = 14, skill = "athletics" }
    , { modifier = 8, skill = "history" }
    , { modifier = 10, skill = "perception" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 50 }
      , hover = None Bool
      , kind = "walk"
      }
    , { feet = { kind = "literal", value = 25 }
      , hover = Some True
      , kind = "fly"
      }
    , { feet = { kind = "literal", value = 50 }
      , hover = None Bool
      , kind = "swim"
      }
    ]
  , traits =
    [ { description = "The giant can breathe air and water."
      , name = "Amphibious"
      }
    ]
  }
}
