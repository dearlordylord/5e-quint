-- Uncanny Metabolism - SRD 5.2.1 Monk level 2.
--
-- Trigger: when rolling Initiative.
-- Recovery: optionally regain all expended Focus Points.
-- Healing: when Focus Points are recovered this way, regain HP equal to
-- Monk level plus one Martial Arts die.
-- Reset: once used, unavailable again until Long Rest.
--
-- The healing amount references the Martial Arts Unit instead of copying its
-- die table, so later Martial Arts die changes remain single-source.

let uncannyMetabolism =
      { acquiredAtLevel = 2
      , className = "monk"

      , id = "monk_uncanny_metabolism"
      , kind = "class_feature"
      , mechanics =
          { family = "initiative_focus_recovery"
          , recovery =
              { when = { kind = "roll_initiative" }
              , optional = True
              , recovers =
                  { kind = "all_expended_uses"
                  , resourceUnitId = "monk_monks_focus"
                  }
              , limit = { kind = "once_until_rest_finished", rest = "long" }
              }
          , healing =
              { kind = "heal_hp"
              , target = "self"
              , amount =
                  { kind = "monk_martial_arts_die_plus_monk_level"
                  , martialArtsUnitId = "monk_martial_arts"
                  }
              }
          }
      , name = "Uncanny Metabolism"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 2: Uncanny Metabolism" }
      }

in  uncannyMetabolism
