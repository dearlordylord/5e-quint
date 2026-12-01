-- Two Extra Attacks — SRD 5.2.1 Fighter level 11.

let extraAttacks =
      { kind = "class_feature"
      , id = "fighter_two_extra_attacks"
      , name = "Two Extra Attacks"
      , className = "fighter"
      , acquiredAtLevel = 11
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md:4844-4846"
          }

      , mechanics =
          { family = "passive"
          , grants =
              [ { kind = "scale_attack_count", additional = 2 } ]
          }
      }

in  extraAttacks
