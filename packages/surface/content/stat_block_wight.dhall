let T = ./_stat_block_types.dhall
in
{ challengeRating = 3
, id = "stat_block_wight"
, kind = "statBlock"
, name = "Wight"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:18834-18916" }
, statBlock =
  { abilityScores =
    { cha = 15, con = 16, dex = 14, int = 10, str = 15, wis = 13 }
  , ac.value = { kind = "literal", value = 14 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The wight makes two attacks, using Necrotic Sword or Necrotic Bow in any combination. It can replace one attack with a use of Life Drain.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Necrotic Sword", attackAbility = "str", attackBonus = +4, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 1, dieSize = 8, flat = Some +2, static = 6 }, rest = [ T.damage { damageType = "necrotic", dice = 1, dieSize = 8, flat = None Integer, static = 4 } ] } } }
    , T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Necrotic Bow", attackAbility = "dex", attackBonus = +4, rangeFeet = { normal = 150, long = 600 }, ammunition = None Text, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 8, flat = Some +2, static = 6 }, rest = [ T.damage { damageType = "necrotic", dice = 1, dieSize = 8, flat = None Integer, static = 4 } ] } } }
    , T.textOnly { procedureOrdinal = 4, name = "Life Drain", description = "Constitution Saving Throw: DC 13, one creature within 5 feet. Failure: 6 (1d8 + 2) Necrotic damage, and the target's Hit Point maximum decreases by an amount equal to the damage taken. A Humanoid slain by this attack rises 24 hours later as a Zombie under the wight's control, unless the Humanoid is restored to life or its body is destroyed. The wight can have no more than twelve zombies under its control at a time.", reason = "unsupported_action_shape" }
    ]
  , alignment = { morality = "evil", order = "neutral" }
  , communication =
    { kind = "spoken_and_understood"
    , languages =
      { additionalLanguages = 1
      , kind = "named_plus_other_languages"
      , languages = [ "Common" ]
      }
    }
  , creatureType = "undead"
  , gear = [ { item = "Studded Leather Armor", quantity = 1 } ]
  , hp = { kind = "literal", value = 82 }
  , immunities =
    { conditions = [ "exhaustion", "poisoned" ], damageTypes = [ "poison" ] }
  , initiative = { modifier = 4, score = 14 }
  , passivePerception = 13
  , resistances = { damageTypes = [ "necrotic" ], kind = "fixed" }
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 2 }
    , { ability = "con", modifier = 3 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 2 }
    , { ability = "wis", modifier = 1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "medium"
  , skillModifiers =
    [ { modifier = 3, skill = "perception" }
    , { modifier = 4, skill = "stealth" }
    ]
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  , traits =
    [ T.trait
        { name = "Sunlight Sensitivity"
        , description =
            "While in sunlight, the wight has Disadvantage on ability checks and attack rolls."
        , effectKind = Some "attack_roll_and_ability_check_disadvantage_in_sunlight"
        }
    ]
  }
}
