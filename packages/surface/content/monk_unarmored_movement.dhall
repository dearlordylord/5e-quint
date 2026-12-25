-- Unarmored Movement - SRD 5.2.1 Monk level 2.
--
-- RAW (Classes / Monk / Level 2: Unarmored Movement):
--   "Your speed increases by 10 feet while you aren't wearing armor or
--    wielding a Shield. This bonus increases when you reach certain Monk
--    levels, as shown on the Monk Features table."
--
-- Monk Features table, "Unarmored Movement" column: +10 ft. at Monk
-- levels 2-5, +15 ft. at 6-9, +20 ft. at 10-13, +25 ft. at 14-17 and
-- +30 ft. at 18-20. The tiers follow the Monk level.

let Predicate =
      { kind : Text
      , categories : Optional (List Text)
      }

let defaultPredicate : Predicate =
      { kind = "", categories = None (List Text) }

let unarmoredMovement =
      { acquiredAtLevel = 2
      , className = "monk"

      , id = "monk_unarmored_movement"
      , kind = "class_feature"
      , mechanics =
          { condition =
              { kind = "all_of"
              , predicates =
                  [ defaultPredicate // { kind = "not_wearing_armor"
                    , categories = Some [ "light", "medium", "heavy" ]
                    }
                  , defaultPredicate // { kind = "not_wielding_shield" }
                  ]
              }
          , family = "passive"
          , grants =
              [ { kind = "modify_speed"
                , delta = 10
                , unit = "feet"
                , scaling =
                  { axis = "class"
                  , tiers =
                    [ { atLevel = 6, delta = 15 }
                    , { atLevel = 10, delta = 20 }
                    , { atLevel = 14, delta = 25 }
                    , { atLevel = 18, delta = 30 }
                    ]
                  }
                }
              ]
          }
      , name = "Unarmored Movement"
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 2: Unarmored Movement" }
      }

in  unarmoredMovement
