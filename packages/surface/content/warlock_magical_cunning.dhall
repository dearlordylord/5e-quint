let magicalCunning =
      { acquiredAtLevel = 2
      , className = "warlock"

      , id = "warlock_magical_cunning"
      , kind = "class_feature"
      , mechanics =
          { family = "pact_slot_recovery"
          , activationCost = { kind = "one_minute_rite" }
          , resource = { kind = "pact_slots", source = "class_record_pact_magic" }
          , requiresExpendedSlots = True
          , recoveryCap =
              { kind = "half_maximum_rounded_up", recoverAllAtClassLevel = 20 }
          , resetCadence = { kind = "long_rest" }
          }
      , name = "Magical Cunning"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 2: Magical Cunning; classes.md#Level 20: Eldritch Master"
          }
      }

in  magicalCunning
