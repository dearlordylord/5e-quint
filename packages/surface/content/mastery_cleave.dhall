-- Cleave — SRD 5.2.1 Mastery Property.
-- On-hit follow-up attack (melee only): a melee attack roll with the same
-- weapon against a second creature within 5 feet of the first and within
-- reach. Its damage adds the ability modifier only if it is negative.
-- Cleave is optional (wielder chooses) and limited to once per turn.

let mastery_cleave =
      { kind = "mastery"
      , id = "mastery_cleave"
      , name = "Cleave"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "equipment.md:98-98"
          }

      , mechanics =
          { family = "on_hit_trigger"
          , trigger =
              { kind = "attack_outcome"
              , on = "attack_hit"
              , filter.anyOf =
                [ { attackSource = "weapon"
                  , attackRange = "melee"
                  , target = "creature"
                  }
                ]
              }
          , optional = True
          , usageLimit = { kind = "once_per_turn" }
          , effect =
              { kind = "follow_up_attack"
              , weapon = "same_weapon"
              , attackRange = "melee"
              , target =
                  { kind = "different_creature_near_first_target"
                  , withinFeetOfFirstTarget = 5
                  , alsoWithin = "your_reach"
                  , notAttackedThisTurn = False
                  }
              , damageAbilityModifier = "negative_only"
              }
          }
      }

in  mastery_cleave
