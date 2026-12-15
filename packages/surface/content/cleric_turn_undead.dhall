-- Turn Undead — SRD 5.2.1 Cleric level 2 Channel Divinity option.
--
-- RAW (Classes / Cleric / Level 2: Channel Divinity, Turn Undead):
--   As a Magic action, you present your Holy Symbol and censure Undead
--   creatures. Each Undead of your choice within 30 feet of you must make a
--   Wisdom saving throw. If the creature fails its save, it has the
--   Frightened and Incapacitated conditions for 1 minute. For that
--   duration, it tries to move as far from you as it can on its turns. This
--   effect ends early on the creature if it takes any damage, if you have
--   the Incapacitated condition, or if you die.
--
-- Each use of Channel Divinity spends one of the Cleric Channel Divinity
-- Unit's uses; the save DC is the Cleric's spell save DC.

let turnUndead =
      { kind = "class_feature"
      , id = "cleric_turn_undead"
      , name = "Turn Undead"
      , className = "cleric"
      , acquiredAtLevel = 2
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 2: Channel Divinity"
          }

      , mechanics =
          { family = "magic_action_save_gated_condition"
          , activationCost = { kind = "standard_action", action = "magic" }
          , spends = { resourceUnitId = "cleric_channel_divinity", amount = 1 }
          , targetSelection =
              { kind = "chosen_creatures_of_type_within_range"
              , rangeFeet = 30
              , creatureTypes = [ "undead" ]
              }
          , save =
              { ability = "wis"
              , dc = { kind = "class_spellcasting_spell_save_dc" }
              }
          , onFail =
              { kind = "apply_conditions"
              , conditions = [ "frightened", "incapacitated" ]
              , duration =
                  { amount = 1
                  , unit = "minute"
                  , endsOn =
                    [ "target_takes_any_damage"
                    , "source_has_incapacitated_condition"
                    , "source_dies"
                    ]
                  }
              , turnBehavior.kind = "move_away_from_source"
              }
          }
      }

in  turnUndead
