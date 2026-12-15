let empoweredEvocation =
      { kind = "class_feature"
      , id = "wizard_empowered_evocation"
      , name = "Empowered Evocation"
      , className = "wizard"
      , acquiredAtLevel = 10
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:11536-11538" }

      , mechanics =
          { family = "spell_damage_roll_ability_modifier"
          , spellFilter =
              { kind = "class_spell_school"
              , spellSourceClassName = "wizard"
              , school = "evocation"
              }
          , ability = "int"
          , damageRollCount = 1
          }
      }

in  empoweredEvocation
