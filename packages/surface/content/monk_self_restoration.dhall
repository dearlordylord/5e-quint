let selfRestoration =
      { kind = "class_feature"
      , id = "monk_self_restoration"
      , name = "Self-Restoration"
      , className = "monk"
      , acquiredAtLevel = 10
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:5226-5230" }

      , mechanics =
          { family = "self_restoration"
          , timing = "end_of_your_turn"
          , removableConditions = [ "charmed", "frightened", "poisoned" ]
          , foodAndDrinkExhaustionPrevented = True
          }
      }

in  selfRestoration
