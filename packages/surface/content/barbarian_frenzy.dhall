-- Frenzy — SRD 5.2.1 Barbarian Path of the Berserker subclass (level 3).
--
-- RAW (Classes / Barbarian / Path of the Berserker / Frenzy):
--   If Reckless Attack is used while Rage is active, the first target hit on
--   the Barbarian's turn by a Strength-based attack takes extra d6 damage
--   equal to the Barbarian's Rage Damage bonus. The damage type is the same
--   as the triggering attack.
--
-- The trigger is a hit with a Strength-based attack on the Barbarian's turn;
-- the text says "target", so an object counts. The Rage and Reckless Attack
-- prerequisite and the first-target limit sit beside the trigger.
--
-- The dice source intentionally references Rage Damage bonus semantics instead
-- of restating the Barbarian level table in this subclass feature record.

let frenzy =
      { id = "barbarian_frenzy"
      , kind = "class_feature"
      , name = "Frenzy"
      , className = "barbarian"
      , acquiredAtLevel = 3

      , provenance =
          { kind = "srd-5.2.1", section = "classes.md#Level 3: Frenzy" }
      , mechanics =
          { family = "on_hit_trigger"
          , trigger =
              { kind = "attack_outcome"
              , on = "attack_hit"
              , filter.anyOf = [ { attackAbility = "str", turn = "your_turn" } ]
              }
          , prerequisite = "rage_active_and_reckless_attack_used_this_turn"
          , hitLimit = "first_target_hit_this_turn"
          , optional = False
          , usageLimit = { kind = "once_per_turn" }
          , effect =
              { kind = "add_attack_damage_dice"
              , damageType = "same_as_attack"
              , dice = { kind = "rage_damage_bonus", dieSize = 6 }
              }
          }
      }

in  frenzy
