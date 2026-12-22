let T = ./_stat_block_types.dhall
in  { challengeRating = 5
, id = "stat_block_xorn"
, kind = "statBlock"
, name = "Xorn"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:19328-19413" }
, statBlock =
  { abilityScores =
    { cha = 11, con = 22, dex = 10, int = 11, str = 17, wis = 10 }
  , ac.value = { kind = "literal", value = 19 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +3 } } ] : List T.Dispatch } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 4, dieSize = 6, flat = Some +3, static = 17 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Claw", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 1, dieSize = 10, flat = Some +3, static = 8 }, rest = [] : List T.Effect } } }
    ]
  , alignment = { morality = "neutral", order = "neutral" }
  , bonusActions =
    [ { description =
          "The xorn moves up to its Speed or Burrow Speed straight toward an enemy it can sense."
      , kind = "textOnly"
      , name = "Charge"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Primordial (Terran)" ] }
    }
  , creatureType = "elemental"
  , hp = { kind = "literal", value = 84 }
  , immunities =
    { conditions = [ "paralyzed", "petrified", "poisoned" ]
    , damageTypes = [ "poison" ]
    }
  , initiative = { modifier = 0, score = 10 }
  , passivePerception = 16
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 0 }
    , { ability = "con", modifier = 6 }
    , { ability = "dex", modifier = 0 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 3 }
    , { ability = "wis", modifier = 0 }
    ]
  , senses =
    [ { kind = "darkvision", rangeFeet = 60 }
    , { kind = "tremorsense", rangeFeet = 60 }
    ]
  , size = "medium"
  , skillModifiers =
    [ { modifier = 6, skill = "perception" }
    , { modifier = 6, skill = "stealth" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 20 }, kind = "walk" }
    , { feet = { kind = "literal", value = 20 }, kind = "burrow" }
    ]
  , traits =
    [ { description =
          "The xorn can burrow through nonmagical, unworked earth and stone. While doing so, the xorn doesn't disturb the material it moves through."
      , name = "Earth Glide"
      }
    , { description =
          "The xorn can pinpoint the location of precious metals and stones within 60 feet of itself."
      , name = "Treasure Sense"
      }
    ]
  }
}
