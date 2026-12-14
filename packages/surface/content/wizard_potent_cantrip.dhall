let potentCantrip =
      { kind = "class_feature"
      , id = "wizard_potent_cantrip"
      , name = "Potent Cantrip"
      , className = "wizard"
      , acquiredAtLevel = 3
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:11528-11531" }

      , mechanics =
          { family = "potent_cantrip"
          , triggers =
            [ { kind = "spell_outcome"
              , on = "attack_missed"
              , filter = { spellLevel = 0, target = "creature" }
              }
            , { kind = "spell_outcome"
              , on = "saving_throw_succeeded"
              , filter = { spellLevel = 0, target = "creature" }
              }
            ]
          , damage = { kind = "half_spell_damage_if_any" }
          , additionalEffect = "none"
          }
      }

in  potentCantrip
