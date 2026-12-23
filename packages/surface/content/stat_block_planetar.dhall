let T = ./_stat_block_types.dhall
in
{ challengeRating = 16
, id = "stat_block_planetar"
, kind = "statBlock"
, name = "Planetar"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:13218-13310" }
, statBlock =
  { abilityScores =
    { cha = 25, con = 24, dex = 20, int = 19, str = 24, wis = 22 }
  , ac.value = { kind = "literal", value = 19 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The planetar makes three Radiant Sword attacks or uses Holy Burst twice.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Radiant Sword", attackAbility = "str", attackBonus = +12, reachFeet = 10, onHit = { first = T.damage { damageType = "slashing", dice = 2, dieSize = 6, flat = Some +7, static = 14 }, rest = [ T.damage { damageType = "radiant", dice = 4, dieSize = 8, flat = None Integer, static = 18 } ] } } }
    , T.textOnly { procedureOrdinal = 3, name = "Holy Burst", description = "Dexterity Saving Throw: DC 20, each enemy in a 20-foot-radius Sphere centered on a point the planetar can see within 120 feet. Failure: 24 (7d6) Radiant damage. Success: Half damage.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting { name = "Spellcasting", ability = "cha", spellSaveDc = Some { kind = "fixed", dc = 20 }, spellAttackBonus = None { kind : Text, value : Integer }, components = Some { v = True, s = True, m = False }, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_evil_and_good", count = None Natural, castAtLevel = None Natural }, rest = [] : List T.SpellRef } }, rest = [ T.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "commune", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "control_weather", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "dispel_evil_and_good", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "raise_dead", count = None Natural, castAtLevel = None Natural } ] } } ] } } }
    ]
  , alignment = { morality = "good", order = "lawful" }
  , bonusActions =
    [ { description =
          "The planetar casts Cure Wounds, Invisibility, Lesser Restoration, or Remove Curse, using the same spellcasting ability as Spellcasting."
      , kind = "textOnly"
      , name = "Divine Aid"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 2 ] }
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages.kind = "all"
    , telepathy.rangeFeet = 120
    }
  , creatureType = "celestial"
  , creatureTypeTags = [ "angel" ]
  , hp = { kind = "literal", value = 262 }
  , immunities.conditions = [ "charmed", "exhaustion", "frightened" ]
  , initiative = { modifier = 10, score = 20 }
  , passivePerception = 21
  , resistances = { damageTypes = [ "radiant" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "daily", uses = 1 }, ordinal = 1, ownership = "each" }
    , { limit = { kind = "daily", uses = 2 }
      , ordinal = 2
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 12 }
    , { ability = "con", modifier = 12 }
    , { ability = "dex", modifier = 5 }
    , { ability = "int", modifier = 4 }
    , { ability = "str", modifier = 12 }
    , { ability = "wis", modifier = 11 }
    ]
  , senses = [ { kind = "truesight", rangeFeet = 120 } ]
  , size = "large"
  , skillModifiers = [ { modifier = 11, skill = "perception" } ]
  , speeds =
    [ { feet = { kind = "literal", value = 40 }
      , hover = None Bool
      , kind = "walk"
      }
    , { feet = { kind = "literal", value = 120 }
      , hover = Some True
      , kind = "fly"
      }
    ]
  , traits =
    [ T.trait
          { name = "Divine Awareness"
          , description = "The planetar knows if it hears a lie."
          , effectKind = None Text
          }
    , T.trait
          { name = "Exalted Restoration"
          , description =
              "If the planetar dies outside Mount Celestia, its body disappears, and it gains a new body instantly, reviving with all its Hit Points somewhere in Mount Celestia."
          , effectKind = None Text
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The planetar has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some
              "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
  }
}
