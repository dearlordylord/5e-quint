let S = ./_stat_block_types.dhall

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
        [ S.textOnly
            { procedureOrdinal = 1
            , name = "Multiattack (Vampire Form Only)"
            , description = "The vampire makes two Grave Strike attacks and uses Bite."
            , reason = "unsupported_action_shape"
            }
        , S.executable
            { procedureOrdinal = 2
            , procedure =
                S.meleeAttack
                  { name = "Grave Strike (Vampire Form Only)"
                  , attackAbility = "str"
                  , attackBonus = +9
                  , reachFeet = 5
                  , onHit =
                    { first =
                        S.damage
                          { damageType = "bludgeoning"
                          , dice = 1
                          , dieSize = 8
                          , flat = Some +4
                          , static = 8
                          }
                    , rest =
                      [ S.damage
                          { damageType = "necrotic"
                          , dice = 2
                          , dieSize = 6
                          , flat = None Integer
                          , static = 7
                          }
                      , S.grappleTarget
                          (   S.defaultGrappleTarget
                          //  { escapeDc = 14
                              , maxCreatureSize = Some "large"
                              , creatureLimit = 2
                              }
                          )
                      ]
                    }
                  }
            }
        , S.textOnly
            { procedureOrdinal = 3
            , name = "Bite (Bat or Vampire Form Only)"
            , description = "Constitution Saving Throw: DC 17, one creature within 5 feet that is willing or that has the Grappled, Incapacitated, or Restrained condition. Failure: 6 (1d4 + 4) Piercing damage plus 13 (3d8) Necrotic damage. The target's Hit Point maximum decreases by an amount equal to the Necrotic damage taken, and the vampire regains Hit Points equal to that amount. A Humanoid reduced to 0 Hit Points by this damage and then buried rises the following sunset as a Vampire Spawn under the vampire's control."
            , reason = "unsupported_action_shape"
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
        [ S.succeedOnFailedSave
          { name = "Legendary Resistance (3/Day, or 4/Day in Lair)"
          , description =
              "If the vampire fails a saving throw, it can choose to succeed instead."
          , uses = S.lairBonusUses { usesOutsideLair = 3, additionalUsesInLair = 1 }
          }
    , S.trait
          { name = "Misty Escape"
          , description =
              "If the vampire drops to 0 Hit Points outside its resting place, the vampire uses Shape-Shift to become mist (no action required). If it can't use Shape-Shift, it is destroyed. While it has 0 Hit Points in mist form, it can't return to its vampire form, and it must reach its resting place within 2 hours or be destroyed. Once in its resting place, it returns to its vampire form and has the Paralyzed condition until it regains any Hit Points, and it regains 1 Hit Point after spending 1 hour there."
          , effectKind = None Text
          }
    , S.trait
          { name = "Spider Climb"
          , description =
              "The vampire can climb difficult surfaces, including along ceilings, without needing to make an ability check."
          , effectKind = None Text
          }
    , S.trait
          { name = "Vampire Weakness"
          , description = "The vampire has these weaknesses:"
          , effectKind = None Text
          }
    , S.trait
          { name = "Forbiddance"
          , description =
              "The vampire can't enter a residence without an invitation from an occupant."
          , effectKind = None Text
          }
    , S.trait
          { name = "Running Water"
          , description =
              "The vampire takes 20 Acid damage if it ends its turn in running water."
          , effectKind = None Text
          }
    , S.trait
          { name = "Stake to the Heart"
          , description =
              "If a weapon that deals Piercing damage is driven into the vampire's heart while the vampire has the Incapacitated condition in its resting place, the vampire has the Paralyzed condition until the weapon is removed."
          , effectKind = None Text
          }
    , S.trait
          { name = "Sunlight"
          , description =
              "The vampire takes 20 Radiant damage if it starts its turn in sunlight. While in sunlight, it has Disadvantage on attack rolls and ability checks."
          , effectKind = None Text
          }
    ]
      }
    }
