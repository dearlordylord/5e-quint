-- Three Extra Attacks — SRD 5.2.1 Fighter level 20.

let extraAttacks =
      { kind = "class_feature"
      , id = "fighter_three_extra_attacks"
      , name = "Three Extra Attacks"
      , className = "fighter"
      , acquiredAtLevel = 20
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md:4856-4858"
          }

      , mechanics =
          { family = "passive"
          , grants =
              [ { kind = "scale_attack_count", additional = 3 } ]
          }
      }

in  extraAttacks
