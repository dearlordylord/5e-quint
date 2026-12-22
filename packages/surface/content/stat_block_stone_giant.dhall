let T = ./_stat_block_types.dhall
in  { challengeRating = 7
, id = "stat_block_stone_giant"
, kind = "statBlock"
, name = "Stone Giant"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16487-16563" }
, statBlock =
  { abilityScores =
    { cha = 9, con = 20, dex = 15, int = 10, str = 23, wis = 12 }
  , ac.value = { kind = "literal", value = 17 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Stone Club", attackAbility = "str", attackBonus = +9, reachFeet = 15, onHit = { first = T.damage { damageType = "bludgeoning", dice = 3, dieSize = 10, flat = Some +6, static = 22 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Boulder", attackAbility = "str", attackBonus = +9, rangeFeet = { normal = 60, long = 240 }, ammunition = None Text, onHit = { first = T.damage { damageType = "bludgeoning", dice = 2, dieSize = 8, flat = Some +6, static = 15 }, rest = [T.conditionIfSize { condition = "prone", maxCreatureSize = "large" }] : List T.Effect } } }
    ]
  , alignment = { morality = "neutral", order = "neutral" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Giant" ] }
    }
  , creatureType = "giant"
  , hp = { kind = "literal", value = 126 }
  , initiative = { modifier = 5, score = 15 }
  , passivePerception = 14
  , reactions =
    [ { description =
          "Trigger: The giant is hit by a ranged attack roll and takes Bludgeoning, Piercing, or Slashing damage from it. Response: The giant reduces the damage it takes from the attack by 11 (1d10 + 6), and if that damage is reduced to 0, the giant can redirect some of the attack's force. Dexterity Saving Throw: DC 17, one creature the giant can see within 60 feet. Failure: 11 (1d10 + 6) Force damage."
      , kind = "textOnly"
      , name = "Deflect Missile"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 1 ] }
      }
    ]
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = 5 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -1 }
    , { ability = "con", modifier = +8 }
    , { ability = "dex", modifier = +5 }
    , { ability = "int", modifier = +0 }
    , { ability = "str", modifier = +6 }
    , { ability = "wis", modifier = +4 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "huge"
  , skillModifiers =
    [ { modifier = 12, skill = "athletics" }
    , { modifier = 4, skill = "perception" }
    , { modifier = 5, skill = "stealth" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
  }
}
