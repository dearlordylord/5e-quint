let T = ./_stat_block_types.dhall

in  { challengeRating = 13
, id = "stat_block_vampire"
, kind = "statBlock"
, name = "Vampire"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:17626-17738" }
, statBlock =
  { abilityScores =
    { cha = 18, con = 18, dex = 18, int = 17, str = 18, wis = 15 }
  , ac.value = { kind = "literal", value = 16 }
  , actions =
    [ { description =
          "The vampire makes two Grave Strike attacks and uses Bite."
      , kind = "textOnly"
      , name = "Multiattack (Vampire Form Only)"
      , procedureOrdinal = 1
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    , { description =
          "Melee Attack Roll: +9, reach 5 ft. Hit: 8 (1d8 + 4) Bludgeoning damage plus 7 (2d6) Necrotic damage. If the target is a Large or smaller creature, it has the Grappled condition (escape DC 14) from one of two hands."
      , kind = "textOnly"
      , name = "Grave Strike (Vampire Form Only)"
      , procedureOrdinal = 2
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    , { description =
          "Constitution Saving Throw: DC 17, one creature within 5 feet that is willing or that has the Grappled, Incapacitated, or Restrained condition. Failure: 6 (1d4 + 4) Piercing damage plus 13 (3d8) Necrotic damage. The target's Hit Point maximum decreases by an amount equal to the Necrotic damage taken, and the vampire regains Hit Points equal to that amount. A Humanoid reduced to 0 Hit Points by this damage and then buried rises the following sunset as a Vampire Spawn under the vampire's control."
      , kind = "textOnly"
      , name = "Bite (Bat or Vampire Form Only)"
      , procedureOrdinal = 3
      , reason = "unsupported_action_shape"
      , resourceRefs.kind = "none"
      }
    ]
  , alignment = { morality = "evil", order = "lawful" }
  , bonusActions =
    [ { description =
          "The vampire casts Charm Person, requiring no spell components and using Charisma as the spellcasting ability (spell save DC 17), and the duration is 24 hours. The Charmed target is a willing recipient of the vampire's Bite, the damage of which doesn't end the spell. When the spell ends, the target is unaware it was Charmed by the vampire."
      , kind = "textOnly"
      , name = "Charm"
      , procedureOrdinal = 1
      , reason = "unsupported_procedure_family"
      , resourceRefs = { kind = "some", ordinals = Some [ 1 ] }
      }
    , { description =
          "If the vampire isn't in sunlight or running water, it shape-shifts into a Tiny bat (Speed 5 ft., Fly Speed 30 ft.) or a Medium cloud of mist (Speed 5 ft., Fly Speed 20 ft. [hover]), or it returns to its vampire form. Anything it is wearing transforms with it. While in bat form, the vampire can't speak. Its game statistics, other than its size and Speed, are unchanged. While in mist form, the vampire can't take any actions, speak, or manipulate objects. It is weightless and can enter an enemy's space and stop there. If air can pass through a space, the mist can do so, but it can't pass through liquid. It has Resistance to all damage, except the damage it takes from sunlight."
      , kind = "textOnly"
      , name = "Shape-Shift"
      , procedureOrdinal = 2
      , reason = "unsupported_action_shape"
      , resourceRefs = { kind = "none", ordinals = None (List Natural) }
      }
    ]
  , communication =
    { kind = "spoken_and_understood"
    , languages =
      { additionalLanguages = 2
      , kind = "named_plus_other_languages"
      , languages = [ "Common" ]
      }
    }
  , creatureType = "undead"
  , hp = { kind = "literal", value = 195 }
  , initiative = { modifier = 14, score = 24 }
  , legendaryActions =
    { entries =
      [ { description =
            "The vampire casts Command, requiring no spell components and using Charisma as the spellcasting ability (spell save DC 17). The vampire can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "Beguile"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "The vampire moves up to half its Speed, and it makes one Grave Strike attack."
        , kind = "textOnly"
        , name = "Deathless Strike"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses =
      { additionalUsesInLair = 1, kind = "lair_bonus", usesOutsideLair = 3 }
    }
  , passivePerception = 17
  , resistances = { damageTypes = [ "necrotic" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = 5 }
      , ordinal = 1
      , ownership = "shared"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 9 }
    , { ability = "con", modifier = 9 }
    , { ability = "dex", modifier = 9 }
    , { ability = "int", modifier = 3 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 7 }
    ]
  , senses = [ { kind = "darkvision", rangeFeet = 120 } ]
  , size = { kind = "alternatives", options = [ "medium", "small" ] }
  , skillModifiers =
    [ { modifier = 7, skill = "perception" }
    , { modifier = 9, skill = "stealth" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 40 }, kind = "walk" }
    , { feet = { kind = "literal", value = 40 }, kind = "climb" }
    ]
  , traits =
    [ T.succeedOnFailedSave
          { name = "Legendary Resistance (3/Day, or 4/Day in Lair)"
          , description =
              "If the vampire fails a saving throw, it can choose to succeed instead."
          , uses = T.lairBonusUses { usesOutsideLair = 3, additionalUsesInLair = 1 }
          }
    , T.trait
          { name = "Misty Escape"
          , description =
              "If the vampire drops to 0 Hit Points outside its resting place, the vampire uses Shape-Shift to become mist (no action required). If it can't use Shape-Shift, it is destroyed. While it has 0 Hit Points in mist form, it can't return to its vampire form, and it must reach its resting place within 2 hours or be destroyed. Once in its resting place, it returns to its vampire form and has the Paralyzed condition until it regains any Hit Points, and it regains 1 Hit Point after spending 1 hour there."
          , effectKind = None Text
          }
    , T.trait
          { name = "Spider Climb"
          , description =
              "The vampire can climb difficult surfaces, including along ceilings, without needing to make an ability check."
          , effectKind = None Text
          }
    , T.trait
          { name = "Vampire Weakness"
          , description = "The vampire has these weaknesses:"
          , effectKind = None Text
          }
    , T.trait
          { name = "Forbiddance"
          , description =
              "The vampire can't enter a residence without an invitation from an occupant."
          , effectKind = None Text
          }
    , T.trait
          { name = "Running Water"
          , description =
              "The vampire takes 20 Acid damage if it ends its turn in running water."
          , effectKind = None Text
          }
    , T.trait
          { name = "Stake to the Heart"
          , description =
              "If a weapon that deals Piercing damage is driven into the vampire's heart while the vampire has the Incapacitated condition in its resting place, the vampire has the Paralyzed condition until the weapon is removed."
          , effectKind = None Text
          }
    , T.trait
          { name = "Sunlight"
          , description =
              "The vampire takes 20 Radiant damage if it starts its turn in sunlight. While in sunlight, it has Disadvantage on attack rolls and ability checks."
          , effectKind = None Text
          }
    ]
  }
}
