-- Sorcerous Restoration - SRD 5.2.1 Sorcerer level 5.
--
-- This feature does not define a second Sorcery Point pool. It restores
-- expended points from the existing Font of Magic point-pool resource when a
-- Short Rest finishes, up to half Sorcerer level rounded down, once per Long
-- Rest.

let sorcerousRestoration =
      { acquiredAtLevel = 5
      , className = "sorcerer"

      , id = "sorcerer_sorcerous_restoration"
      , kind = "class_feature"
      , mechanics =
          { family = "resource_recovery"
          , recovery =
              { when = { kind = "finish_rest", rest = "short" }
              , optional = True
              , recovers =
                  { kind = "expended_points_up_to"
                  , resourceUnitId = "sorcerer_font_of_magic"
                  , cap = { kind = "half_class_level_rounded_down" }
                  }
              , limit = { kind = "once_until_rest_finished", rest = "long" }
              }
          }
      , name = "Sorcerous Restoration"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 5: Sorcerous Restoration; classes.md#Level 2: Font of Magic" }
      }

in  sorcerousRestoration
