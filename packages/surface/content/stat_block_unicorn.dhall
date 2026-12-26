let T = ./_stat_block_types.dhall
in  { challengeRating = 5
, id = "stat_block_unicorn"
, kind = "statBlock"
, name = "Unicorn"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:17343-17442" }
, statBlock =
  { abilityScores =
    { cha = 16, con = 15, dex = 14, int = 11, str = 18, wis = 17 }
  , ac.value = { kind = "literal", value = 12 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +1 } } ] : List T.Dispatch } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Hooves", attackAbility = "str", attackBonus = +7, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 2, dieSize = 6, flat = Some +4, static = 11 }, rest = [] : List T.Effect } } }
    , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Radiant Horn", attackAbility = "str", attackBonus = +7, reachFeet = 5, onHit = { first = T.damage { damageType = "radiant", dice = 1, dieSize = 10, flat = Some +4, static = 9 }, rest = [] : List T.Effect } } }
    -- SRD monsters-A-Z.md:17423–17425. Daily uses belong to each spell.
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting
        { name = "Spellcasting", ability = "cha"
        , spellSaveDc = Some { kind = "fixed", dc = 14 }
        , spellAttackBonus = None { kind : Text, value : Integer }
        , components = Some { v = False, s = False, m = False }
        , groups =
          { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_evil_and_good", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "druidcraft", count = None Natural, castAtLevel = None Natural } ] } }
          , rest = [ T.limited { resourceOrdinals = { first = 2, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "calm_emotions", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "dispel_evil_and_good", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "entangle", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "pass_without_trace", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "word_of_recall", count = None Natural, castAtLevel = None Natural } ] } } ]
          }
        }
      }
    ]
  , alignment = { morality = "good", order = "lawful" }
  , bonusActions =
    [ { description =
          "The unicorn touches another creature with its horn and casts Cure Wounds or Lesser Restoration on that creature, using the same spellcasting ability as Spellcasting."
      , kind = "textOnly"
      , name = "Unicorn's Blessing"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 1 ] }
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages =
      { kind = "named", languages = [ "Celestial", "Elvish", "Sylvan" ] }
    , telepathy.rangeFeet = 120
    }
  , creatureType = "celestial"
  , hp = { kind = "literal", value = 97 }
  , immunities =
    { conditions = [ "charmed", "paralyzed", "poisoned" ]
    , damageTypes = [ "poison" ]
    }
  , initiative = { modifier = 8, score = 18 }
  , legendaryActions =
    { entries =
      [ { description =
            "The unicorn moves up to half its Speed without provoking Opportunity Attacks, and it makes one Radiant Horn attack."
        , kind = "textOnly"
        , name = "Charging Horn"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "The unicorn targets itself or one creature it can see within 60 feet of itself. The target gains 10 (3d6) Temporary Hit Points, and its AC increases by 2 until the end of the unicorn's next turn. The unicorn can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "Shimmering Shield"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses = { kind = "fixed", uses = 3 }
    }
  , passivePerception = 13
  , resources =
    [ { limit = { kind = "daily", uses = 3 }
      , ordinal = 1
      , ownership = "shared"
      }
    , { limit = { kind = "daily", uses = 1 }, ordinal = 2, ownership = "each" }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 3 }
    , { ability = "con", modifier = 2 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 0 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 3 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 60 } ]
  , size = "large"
  , speeds = [ { feet = { kind = "literal", value = 50 }, kind = "walk" } ]
  , traits =
    [ T.succeedOnFailedSave
          { name = "Legendary Resistance (3/Day)"
          , description =
              "If the unicorn fails a saving throw, it can choose to succeed instead."
          , uses = T.fixedUses { uses = 3 }
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The unicorn has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
  }
}
