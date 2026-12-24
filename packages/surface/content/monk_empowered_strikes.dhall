-- Empowered Strikes — SRD 5.2.1 Monk level 6.
--
-- RAW (Classes / Monk / Level 6: Empowered Strikes):
--   Whenever you deal damage with your Unarmed Strike, it can deal your choice
--   of Force damage or its normal damage type.

let empoweredStrikes =
      { kind = "class_feature"
      , id = "monk_empowered_strikes"
      , name = "Empowered Strikes"
      , className = "monk"
      , acquiredAtLevel = 6
      , provenance = { kind = "srd-5.2.1", section = "classes.md:5202-5204" }
      , mechanics =
          { family = "passive"
          , grants =
            [ { kind = "grant_unarmed_strike_damage_type_choice"
              , damageTypeChoice = [ "force", "unarmed_strike_normal" ]
              }
            ]
          }
      }

in  empoweredStrikes
