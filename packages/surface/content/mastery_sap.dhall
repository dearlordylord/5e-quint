-- Sap — SRD 5.2.1 Mastery Property.
-- On-hit rider: target has Disadvantage on its next attack roll
-- before the start of the attacker's next turn.
-- Sap is always-on (optional = False) with no once-per-turn usage limit.

let sap =
      { kind = "mastery"
      , id = "mastery_sap"
      , name = "Sap"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "equipment.md:106-106"
          }

      , mechanics =
          { family = "on_hit_trigger"
          , trigger =
              { kind = "attack_outcome"
              , on = "attack_hit"
              , filter.anyOf = [ { attackSource = "weapon", target = "creature" } ]
              }
          , optional = False
          , effect =
              { kind = "modify_roll_advantage"
              , mode = "disadvantage"
              , on = [ "attack_roll" ]
              , count = 1
              , expiresOn = { kind = "target_uses_or_turn_start" }
              }
          }
      }

in  sap
