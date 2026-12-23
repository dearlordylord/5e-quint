let T = ./_stat_block_types.dhall
in
{ challengeRating = 5
, id = "stat_block_werebear"
, kind = "statBlock"
, name = "Werebear"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:18065-18144" }
, statBlock =
  { abilityScores =
    { cha = 12, con = 17, dex = 10, int = 11, str = 19, wis = 12 }
  , ac.value = { kind = "literal", value = 15 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The werebear makes two attacks, using Handaxe or Rend in any combination. It can replace one attack with a Bite attack.", reason = "unsupported_action_shape" }
    , T.textOnly { procedureOrdinal = 2, name = "Bite (Bear or Hybrid Form Only)", description = "Melee Attack Roll: +7, reach 5 ft. Hit: 17 (2d12 + 4) Piercing damage. If the target is a Humanoid, it is subjected to the following effect. Constitution Saving Throw: DC 14. Failure: The target is cursed. If the cursed target drops to 0 Hit Points, it instead becomes a Werebear under the GM's control and has 10 Hit Points. Success: The target is immune to this werebear's curse for 24 hours.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 3, procedure = T.meleeOrRangedAttack { name = "Handaxe (Humanoid or Hybrid Form Only)", attackAbility = "str", attackBonus = +7, reachFeet = 5, rangeFeet = { normal = 20, long = 60 }, thrownWeapon = Some (T.thrownFromGear { gearOrdinal = 1 }), onHit = { first = T.damage { damageType = "slashing", dice = 3, dieSize = 6, flat = Some +4, static = 14 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 4, procedure = T.meleeAttack { name = "Rend (Bear or Hybrid Form Only)", attackAbility = "str", attackBonus = +7, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 8, flat = Some +4, static = 13 }, rest = [] : List T.Effect } } }
    ]
  , alignment = { morality = "good", order = "neutral" }
  , bonusActions =
    [ { description =
          "The werebear shape-shifts into a Large bear-humanoid hybrid form or a Large bear, or it returns to its true humanoid form. Its game statistics, other than its size, are the same in each form. Any equipment it is wearing or carrying isn't transformed."
      , kind = "textOnly"
      , name = "Shape-Shift"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages =
      { kind = "named", languages = [ "Common (can't speak in bear form)" ] }
    }
  , creatureType = "monstrosity"
  , creatureTypeTags = [ "lycanthrope" ]
  , gear = [ { item = "Handaxe", quantity = 4 } ]
  , hp = { kind = "literal", value = 135 }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 17
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 1 }
    , { ability = "con", modifier = 3 }
    , { ability = "dex", modifier = 0 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 1 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers = [ { modifier = 7, skill = "perception" } ]
  , speeds =
    [ { availability = None { forms : List Text, kind : Text }
      , feet = { kind = "literal", value = 30 }
      , kind = "walk"
      }
    , { availability = Some { forms = [ "bear" ], kind = "forms_only" }
      , feet = { kind = "literal", value = 40 }
      , kind = "walk"
      }
    , { availability = Some { forms = [ "bear" ], kind = "forms_only" }
      , feet = { kind = "literal", value = 30 }
      , kind = "climb"
      }
    ]
  }
}
