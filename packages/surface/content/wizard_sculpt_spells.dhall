let sculptSpells =
      { kind = "class_feature"
      , id = "wizard_sculpt_spells"
      , name = "Sculpt Spells"
      , className = "wizard"
      , acquiredAtLevel = 6
      , provenance =
          { kind = "srd-5.2.1", section = "classes.md:11532-11535" }

      , mechanics =
          { family = "spell_save_protected_creatures"
          , spellFilter = { kind = "spell_school", school = "evocation" }
          , maxCreatures = { kind = "one_plus_spell_level" }
          , creatures = "other_affected_creatures_caster_sees"
          , savingThrow = "automatic_success"
          , successDamage = "none_instead_of_half"
          }
      }

in  sculptSpells
