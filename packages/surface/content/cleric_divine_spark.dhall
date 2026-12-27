-- Divine Spark — SRD 5.2.1 Cleric level 2 Channel Divinity option.
--
-- RAW (Classes / Cleric / Level 2: Channel Divinity, Divine Spark):
--   As a Magic action, you point your Holy Symbol at another creature you
--   can see within 30 feet of yourself and focus divine energy at it. Roll
--   1d8 and add your Wisdom modifier. You either restore Hit Points to the
--   creature equal to that total or force the creature to make a
--   Constitution saving throw. On a failed save, the creature takes Necrotic
--   or Radiant damage (your choice) equal to that total. On a successful
--   save, the creature takes half as much damage (round down).
--
--   You roll an additional d8 when you reach Cleric levels 7 (2d8), 13
--   (3d8), and 18 (4d8).
--
-- Each use spends one of the Cleric Channel Divinity Unit's uses; the save
-- DC is the Cleric's spell save DC.

let divineSparkDice =
      { kind = "threshold_tiers"
      , axis = "class"
      , base = { dice = 1, dieSize = 8, abilityModifier = "wis" }
      , tiers =
        [ { atLevel = 7, override.dice = 2 }
        , { atLevel = 13, override.dice = 3 }
        , { atLevel = 18, override.dice = 4 }
        ]
      }

let divineSpark =
      { kind = "class_feature"
      , id = "cleric_divine_spark"
      , name = "Divine Spark"
      , className = "cleric"
      , acquiredAtLevel = 2
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 2: Channel Divinity"
          }
      , mechanics =
          { family = "magic_action_heal_or_save_damage"
          , activationCost = { kind = "standard_action", action = "magic" }
          , spends = { resourceUnitId = "cleric_channel_divinity", amount = 1 }
          , targetSelection =
              { kind = "another_visible_creature_within_range"
              , rangeFeet = 30
              }
          , amount = divineSparkDice
          , healing.kind = "restore_hit_points"
          , save =
              { ability = "con"
              , dc.kind = "class_spellcasting_spell_save_dc"
              }
          , damage =
              { damageTypeChoice = [ "necrotic", "radiant" ]
              , onSuccess = "half_damage"
              }
          }
      }

in  divineSpark
