-- Sear Undead - SRD 5.2.1 Cleric level 5.
--
-- RAW: "Whenever you use Turn Undead, you can roll a number of d8s equal to
-- your Wisdom modifier (minimum of 1d8) and add the rolls together. Each
-- Undead that fails its saving throw against that use of Turn Undead takes
-- Radiant damage equal to the roll's total. This damage doesn't end the turn
-- effect."
--
-- An augment of Turn Undead: an optional roll whose total each creature that
-- fails its save takes as damage, without ending the effect.

{ acquiredAtLevel = 5
, className = "cleric"
, id = "cleric_sear_undead"
, kind = "class_feature"
, mechanics =
  { family = "feature_augment"
  , featureUnitId = "cleric_turn_undead"
  , additions =
    [ { kind = "optional_damage_roll_on_failed_save"
      , dice =
        { count = { kind = "ability_modifier", ability = "wis", minimum = 1 }
        , dieSize = 8
        }
      , damageType = "radiant"
      }
    ]
  }
, name = "Sear Undead"
, provenance =
  { kind = "srd-5.2.1"
  , section = "classes.md#Level 5: Sear Undead; classes.md#Level 2: Channel Divinity"
  }
}
