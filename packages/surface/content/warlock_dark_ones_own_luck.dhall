-- Dark One's Own Luck — SRD 5.2.1 Warlock Fiend Patron level 6.
--
-- RAW (Classes / Warlock / Level 6: Dark One's Own Luck):
--   When you make an ability check or a saving throw, you can use this
--   feature to add 1d10 to your roll, after seeing the roll but before any
--   of the roll's effects occur. Uses equal your Charisma modifier (minimum
--   of once), no more than once per roll; regain all on a Long Rest.
--
-- Nothing limits it to a roll that fails, so its trigger is any ability check
-- or saving throw, once the roll is seen.

let darkOnesOwnLuck =
      { kind = "class_feature"
      , id = "warlock_dark_ones_own_luck"
      , name = "Dark One's Own Luck"
      , className = "warlock"
      , acquiredAtLevel = 6
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 6: Dark One's Own Luck"
          }

      , mechanics =
          { family = "d20_test_feature_die"
          , trigger =
              { kind = "d20_test"
              , tests = [ "ability_check", "saving_throw" ]
              }
          , spends =
              { kind = "own_use"
              , resource =
                  { kind = "use_count"
                  , cap =
                      { kind = "ability_modifier", ability = "cha", minimum = 1 }
                  }
              , resetCadence = { kind = "long_rest" }
              }
          , bonus = { kind = "dice", expr = { dice = 1, dieSize = 10 } }
          , refundSpendOnStillFailed = False
          }
      }

in  darkOnesOwnLuck
