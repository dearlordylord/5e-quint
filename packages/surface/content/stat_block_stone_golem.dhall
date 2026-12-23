let T = ./_stat_block_types.dhall

in  { challengeRating = 10
, id = "stat_block_stone_golem"
, kind = "statBlock"
, name = "Stone Golem"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:16567-16651" }
, statBlock =
  { abilityScores = { cha = 1, con = 20, dex = 9, int = 3, str = 22, wis = 11 }
  , ac.value = { kind = "literal", value = 18 }
  , actions = [ T.executable { procedureOrdinal = 1, procedure = T.multiattackWithChoices { name = "Multiattack", dispatches = { first = T.DispatchChoice.Choice { procedureOrdinals = { first = 2, second = 3, rest = [] : List Natural }, count = { kind = "literal", value = +2 } }, rest = [] : List T.DispatchChoice } } }, T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Slam", attackAbility = "str", attackBonus = +10, reachFeet = 5, onHit = { first = T.damage { damageType = "bludgeoning", dice = 2, dieSize = 8, flat = Some +6, static = 15 }, rest = [ T.damage { damageType = "force", dice = 2, dieSize = 8, flat = None Integer, static = 9 } ] } } }, T.executable { procedureOrdinal = 3, procedure = T.rangedAttack { name = "Force Bolt", attackAbility = "con", attackBonus = +9, rangeFeet = { normal = 120, long = 120 }, ammunition = None Text, onHit = { first = T.damage { damageType = "force", dice = 4, dieSize = 10, flat = None Integer, static = 22 }, rest = [] : List T.Effect } } } ]
  , alignment = "unaligned"
  , bonusActions =
    [ { description =
          "The golem casts the Slow spell, requiring no spell components and using Constitution as the spellcasting ability (spell save DC 17)."
      , kind = "textOnly"
      , name = "Slow"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = [ 1 ] }
      }
    ]
  , communication =
    { kind = "understood_but_cannot_speak"
    , languages =
      { additionalLanguages = 2
      , kind = "named_plus_other_languages"
      , languages = [ "Common" ]
      }
    }
  , creatureType = "construct"
  , hp = { kind = "literal", value = 220 }
  , immunities =
    { conditions =
      [ "charmed"
      , "exhaustion"
      , "frightened"
      , "paralyzed"
      , "petrified"
      , "poisoned"
      ]
    , damageTypes = [ "poison", "psychic" ]
    }
  , initiative = { modifier = 3, score = 13 }
  , passivePerception = 10
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = 5 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = -5 }
    , { ability = "con", modifier = +5 }
    , { ability = "dex", modifier = -1 }
    , { ability = "int", modifier = -4 }
    , { ability = "str", modifier = +6 }
    , { ability = "wis", modifier = +0 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 120 } ]
  , size = "large"
  , speeds = [ { feet = { kind = "literal", value = 30 }, kind = "walk" } ]
  , traits =
    [ T.trait
          { name = "Immutable Form"
          , description = "The golem can't shape-shift."
          , effectKind = None Text
          }
    , T.trait
          { name = "Magic Resistance"
          , description =
              "The golem has Advantage on saving throws against spells and other magical effects."
          , effectKind = Some
              "saving_throw_advantage_against_spell_or_other_magical_effect"
          }
    ]
  }
}
