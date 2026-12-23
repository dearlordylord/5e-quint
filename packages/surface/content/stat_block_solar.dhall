let T = ./_stat_block_types.dhall
in
{ challengeRating = 21
, id = "stat_block_solar"
, kind = "statBlock"
, name = "Solar"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15711-15814" }
, statBlock =
  { abilityScores =
    { cha = 30, con = 26, dex = 22, int = 25, str = 26, wis = 25 }
  , ac.value = { kind = "literal", value = 21 }
  , actions =
    [ T.textOnly { procedureOrdinal = 1, name = "Multiattack", description = "The solar makes two Flying Sword attacks. It can replace one attack with a use of Slaying Bow.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeOrRangedAttack { name = "Flying Sword", attackAbility = "str", attackBonus = +15, reachFeet = 10, rangeFeet = { normal = 120, long = 120 }, thrownWeapon = Some (T.thrownAndReturnsTo "hand_or_hovering_within_5_feet"), onHit = { first = T.damage { damageType = "slashing", dice = 4, dieSize = 6, flat = Some +8, static = 22 }, rest = [ T.damage { damageType = "radiant", dice = 8, dieSize = 8, flat = None Integer, static = 36 } ] } } }
    , T.textOnly { procedureOrdinal = 3, name = "Slaying Bow", description = "Dexterity Saving Throw: DC 21, one creature the solar can see within 600 feet. Failure: If the creature has 100 Hit Points or fewer, it dies. It otherwise takes 24 (4d8 + 6) Piercing damage plus 36 (8d8) Radiant damage.", reason = "unsupported_action_shape" }
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting { name = "Spellcasting", ability = "cha", spellSaveDc = Some { kind = "fixed", dc = 25 }, spellAttackBonus = None { kind : Text, value : Integer }, components = Some { v = True, s = True, m = False }, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_evil_and_good", count = None Natural, castAtLevel = None Natural }, rest = [] : List T.SpellRef } }, rest = [ T.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "commune", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "control_weather", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "dispel_evil_and_good", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "resurrection", count = None Natural, castAtLevel = None Natural } ] } } ] } } }
    ]
  , alignment = { morality = "good", order = "lawful" }
  , bonusActions =
    [ { description =
          "The solar casts Cure Wounds (level 2 version), Lesser Restoration, or Remove Curse, using the same spellcasting ability as Spellcasting."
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
  , hp = { kind = "literal", value = 297 }
  , immunities =
    { conditions = [ "charmed", "exhaustion", "frightened", "poisoned" ]
    , damageTypes = [ "poison", "radiant" ]
    }
  , initiative = { modifier = 20, score = 30 }
  , legendaryActions =
    { entries =
      [ { description =
            "Constitution Saving Throw: DC 25, one creature the solar can see within 120 feet. Failure: The target has the Blinded condition for 1 minute. Failure or Success: The solar can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "Blinding Gaze"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "The solar teleports up to 60 feet to an unoccupied space it can see. Dexterity Saving Throw: DC 25, each creature in a 10-foot Emanation originating from the solar at its destination space. Failure: 11 (2d10) Radiant damage. Success: Half damage."
        , kind = "textOnly"
        , name = "Radiant Teleport"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses = { kind = "fixed", uses = 3 }
    }
  , passivePerception = 24
  , resources =
    [ { limit = { kind = "daily", uses = 1 }, ordinal = 1, ownership = "each" }
    , { limit = { kind = "daily", uses = 3 }
      , ordinal = 2
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 10 }
    , { ability = "con", modifier = 8 }
    , { ability = "dex", modifier = 6 }
    , { ability = "int", modifier = 7 }
    , { ability = "str", modifier = 8 }
    , { ability = "wis", modifier = 7 }
    ]
  , senses = [ { kind = "truesight", rangeFeet = 120 } ]
  , size = "large"
  , skillModifiers = [ { modifier = 14, skill = "perception" } ]
  , speeds =
    [ { feet = { kind = "literal", value = 50 }
      , hover = None Bool
      , kind = "walk"
      }
    , { feet = { kind = "literal", value = 150 }
      , hover = Some True
      , kind = "fly"
      }
    ]
  , traits =
    [ T.trait
          { name = "Divine Awareness"
          , description = "The solar knows if it hears a lie."
          , effectKind = None Text
          }
    , T.trait
          { name = "Exalted Restoration"
          , description =
              "If the solar dies outside Mount Celestia, its body disappears, and it gains a new body instantly, reviving with all its Hit Points somewhere in Mount Celestia."
          , effectKind = None Text
          }
    , T.succeedOnFailedSave
          { name = "Legendary Resistance (4/Day)"
          , description =
              "If the solar fails a saving throw, it can choose to succeed instead."
          , uses = T.fixedUses { uses = 4 }
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The solar has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
  }
}
