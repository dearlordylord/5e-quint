let arcaneRecovery =
      { kind = "class_feature"
      , id = "wizard_arcane_recovery"
      , name = "Arcane Recovery"
      , className = "wizard"
      , acquiredAtLevel = 1
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md:10241-10245"
          }

      , mechanics =
          { family = "resource_recovery"
          , recovery =
              { when = { kind = "finish_rest", rest = "short" }
              , optional = True
              , recovers =
                  { kind = "expended_spell_slots_by_combined_level"
                  , combinedLevelCap = { kind = "half_class_level_rounded_up" }
                  , maximumSlotLevelExclusive = 6
                  }
              , limit = { kind = "once_until_rest_finished", rest = "long" }
              }
          }
      }

in  arcaneRecovery
