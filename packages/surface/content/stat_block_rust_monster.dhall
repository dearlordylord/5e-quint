let T = ./_stat_block_types.dhall
in
{ challengeRating = 0.5
, id = "stat_block_rust_monster"
, kind = "statBlock"
, name = "Rust Monster"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:14401-14484" }
, statBlock =
  { abilityScores = { cha = 6, con = 13, dex = 12, int = 2, str = 13, wis = 13 }
  , ac.value = { kind = "literal", value = 14 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The rust monster makes one Bite attack and uses Antennae twice.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Bite", attackAbility = "str", attackBonus = +3, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 1, dieSize = 8, flat = Some +1, static = 5 }, rest = [] : List T.Effect } } }
    , T.textOnly { procedureOrdinal = 3, name = "Antennae", description = "The rust monster targets one nonmagical metal object—armor or a weapon—worn or carried by a creature within 5 feet of itself. Dexterity Saving Throw: DC 11, the creature with the object. Failure: The object takes a −1 penalty to the AC it offers (armor) or to its attack rolls (weapon). Armor is destroyed if the penalty reduces its AC to 10, and a weapon is destroyed if its penalty reaches −5. The penalty can be removed by casting the Mending spell on the armor or weapon.", reason = "unsupported_action_shape" }
    , T.textOnly { procedureOrdinal = 4, name = "Destroy Metal", description = "The rust monster touches a nonmagical metal object within 5 feet of itself that isn't being worn or carried. The touch destroys a 1-foot Cube of the object.", reason = "unsupported_action_shape" }
    ]
  , alignment = "unaligned"
  , communication.kind = "none"
  , creatureType = "monstrosity"
  , hp = { kind = "literal", value = 33 }
  , initiative = { modifier = 1, score = 11 }
  , passivePerception = 11
  , reactions =
    [ { description =
          "Trigger: An attack roll hits the rust monster. Response: The rust monster uses Antennae."
      , kind = "textOnly"
      , name = "Reflexive Antennae"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs.kind = "none"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -2 }
    , { ability = "con", modifier = +1 }
    , { ability = "dex", modifier = +1 }
    , { ability = "int", modifier = -4 }
    , { ability = "str", modifier = +1 }
    , { ability = "wis", modifier = +1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "medium"
  , speeds = [ { feet = { kind = "literal", value = 40 }, kind = "walk" } ]
  , traits =
    [ { description =
          "The rust monster can pinpoint the location of ferrous metal within 30 feet of itself."
      , name = "Iron Scent"
      }
    ]
  }
}
