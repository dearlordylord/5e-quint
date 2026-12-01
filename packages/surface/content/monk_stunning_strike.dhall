-- Stunning Strike -- SRD 5.2.1 Monk level 5.
--
-- RAW (Classes / Monk / Level 5: Stunning Strike):
--   Once per turn, after hitting a creature with a Monk weapon or Unarmed
--   Strike, expend 1 Focus Point. The target makes a Constitution saving
--   throw. A failed save applies Stunned until the start of the Monk's next
--   turn. A successful save halves Speed until then and grants Advantage on
--   the next attack roll made against the target before then.
--
-- RAW (Classes / Monk / Level 1: Martial Arts): Monk weapons are "Simple
--   Melee weapons" and "Martial Melee weapons that have the Light property".

let stunningStrike =
      { kind = "class_feature"
      , id = "monk_stunning_strike"
      , name = "Stunning Strike"
      , className = "monk"
      , acquiredAtLevel = 5
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 5: Stunning Strike"
          }

      , mechanics =
          { family = "stunning_strike"
          , trigger =
              { kind = "attack_outcome"
              , on = "attack_hit"
              , filter.anyOf =
                [ { attackSource = Some "unarmed_strike"
                  , weaponCategory = None Text
                  , weaponUsage = None Text
                  , weaponProperties = None (List Text)
                  , target = "creature"
                  }
                , { attackSource = None Text
                  , weaponCategory = Some "simple"
                  , weaponUsage = Some "melee"
                  , weaponProperties = None (List Text)
                  , target = "creature"
                  }
                , { attackSource = None Text
                  , weaponCategory = Some "martial"
                  , weaponUsage = Some "melee"
                  , weaponProperties = Some [ "light" ]
                  , target = "creature"
                  }
                ]
              }
          , usageLimit = { kind = "once_per_turn" }
          , optional = True
          , spends = { resourceUnitId = "monk_monks_focus", amount = 1 }
          , savingThrow = { ability = "con" }
          , onFail =
              { kind = "apply_condition"
              , condition = "stunned"
              , expires = "start_of_source_next_turn"
              }
          , onSuccess =
              { speed =
                  { kind = "halve"
                  , expires = "start_of_source_next_turn"
                  }
              , attackRoll =
                  { mode = "advantage"
                  , appliesTo =
                      "next_attack_roll_against_target_before_expiration"
                  }
              }
          }
      }

in  stunningStrike
