let remarkableAthlete =
      { kind = "class_feature"
      , id = "fighter_remarkable_athlete"
      , name = "Remarkable Athlete"
      , className = "fighter"
      , acquiredAtLevel = 3
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md:4869-4874"
          }

      , mechanics =
          { family = "remarkable_athlete"
          , initiative = { kind = "roll_advantage", roll = "initiative" }
          , abilityCheck =
              { kind = "roll_advantage"
              , ability = "str"
              , skill = "athletics"
              }
          , criticalHitMovement =
              { trigger =
                  { kind = "attack_outcome"
                  , on = "critical_hit"
                  , filter.anyOf = [ {=} ]
                  }
              , timing = "immediately_after_trigger"
              , distance = { kind = "half_speed" }
              , opportunityAttacks = "does_not_provoke"
              }
          }
      }

in  remarkableAthlete
