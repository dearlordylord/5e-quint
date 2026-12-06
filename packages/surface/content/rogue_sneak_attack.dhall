-- Sneak Attack — SRD 5.2.1 Rogue level 1.
--
-- RAW (Classes / Rogue / Level 1: Sneak Attack):
--   "Once per turn, you can deal an extra 1d6 damage to one creature you hit
--   with an attack roll if you have Advantage on the roll and the attack uses
--   a Finesse or a Ranged weapon."
--
-- The trigger is the hit with a Finesse or a Ranged weapon against a creature.
-- The roll requirement (Advantage, or an ally within 5 feet of the target and
-- no Disadvantage) sits beside it, since it reads the roll and the battlefield
-- rather than the attack. The runtime projects the same-as-weapon damage type
-- at attack resolution time.
let sneakAttack =
      { id = "rogue_sneak_attack"
      , kind = "class_feature"
      , name = "Sneak Attack"
      , className = "rogue"
      , acquiredAtLevel = 1

      , provenance =
        { kind = "srd-5.2.1", section = "classes.md#Rogue Class Features; classes.md#Level 1: Sneak Attack" }
      , mechanics =
        { family = "on_hit_trigger"
        , trigger =
          { kind = "attack_outcome"
          , on = "attack_hit"
          , filter.anyOf =
            [ { attackSource = "weapon"
              , weaponUsage = None Text
              , weaponProperties = Some [ "finesse" ]
              , target = "creature"
              }
            , { attackSource = "weapon"
              , weaponUsage = Some "ranged"
              , weaponProperties = None (List Text)
              , target = "creature"
              }
            ]
          }
        , eligibility =
            "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage"
        , optional = True
        , usageLimit = { kind = "once_per_turn" }
        , effect =
          { kind = "add_attack_damage_dice"
          , damageType = "same_as_attack"
          , dice =
            { kind = "class_level_table"
            , dieSize = 6
            , dice =
              [ { atLevel = 1, count = 1 }
              , { atLevel = 3, count = 2 }
              , { atLevel = 5, count = 3 }
              , { atLevel = 7, count = 4 }
              , { atLevel = 9, count = 5 }
              , { atLevel = 11, count = 6 }
              , { atLevel = 13, count = 7 }
              , { atLevel = 15, count = 8 }
              , { atLevel = 17, count = 9 }
              , { atLevel = 19, count = 10 }
              ]
            }
          }
        }
      }

in  sneakAttack
