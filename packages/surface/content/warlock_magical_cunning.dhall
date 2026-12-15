let magicalCunning =
      { acquiredAtLevel = 2
      , className = "warlock"

      , id = "warlock_magical_cunning"
      , kind = "class_feature"
      , mechanics =
          { family = "resource_recovery"
          , recovery =
              { when =
                  { kind = "activation"
                  , activationCost = { kind = "one_minute_rite" }
                  }
              , optional = True
              , recovers =
                  { kind = "expended_pact_slots_up_to"
                  , cap = { kind = "half_maximum_rounded_up" }
                  , recoverAllAtClassLevel = 20
                  }
              , limit = { kind = "once_until_rest_finished", rest = "long" }
              }
          }
      , name = "Magical Cunning"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 2: Magical Cunning; classes.md#Level 20: Eldritch Master"
          }
      }

in  magicalCunning
