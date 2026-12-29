{ synthetic_reef_edge =
  { kind = "class_feature"
  , name = "Synthetic Reef Edge"
  , className = "rogue"
  , acquiredAtLevel = 1
  , mechanics =
    { family = "on_hit_trigger"
    , trigger =
      { kind = "attack_outcome"
      , on = "attack_hit"
      , filter.anyOf =
        [ { attackSource = "weapon"
          , weaponProperties = Some [ "finesse" ]
          , target = "creature"
          }
        ]
      }
    , eligibility =
      "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage"
    , optional = True
    , usageLimit = { kind = "once_per_turn" }
    , effect =
      { kind = "add_attack_damage_dice"
      , damageType = "same_as_attack"
      , dice =
        { kind = "class_level_table"
        , dieSize = 6
        , dice = [ { atLevel = 1, count = 1 }, { atLevel = 5, count = 3 } ]
        }
      }
    }
  }
, synthetic_plain_edge =
  { kind = "class_feature"
  , name = "Synthetic Plain Edge"
  , className = "rogue"
  , acquiredAtLevel = 5
  , mechanics =
    { family = "on_hit_trigger"
    , trigger =
      { kind = "attack_outcome"
      , on = "attack_hit"
      , filter.anyOf =
        [ { attackSource = "weapon", target = "creature", turn = "your_turn" } ]
      }
    , optional = True
    , usageLimit = { kind = "once_per_turn" }
    , effect =
      { kind = "add_attack_damage_dice"
      , damageType = "same_as_attack"
      , dice =
        { kind = "class_level_table"
        , dieSize = 6
        , dice = [ { atLevel = 5, count = 3 } ]
        }
      }
    }
  }
, synthetic_reef_followup =
  { kind = "class_feature"
  , name = "Synthetic Reef Follow-up"
  , className = "rogue"
  , acquiredAtLevel = 5
  , mechanics =
    { family = "cunning_strike"
    , trigger =
      { kind = "deal_sneak_attack_damage"
      , sourceUnitId = "synthetic_reef_edge"
      }
    , choice = { kind = "choose_one", maxOptions = 1 }
    , effectSaveDc =
      { kind = "class_feature_ability_save_dc", base = 8, ability = "dex" }
    , options =
      [ < poison :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , requires : { kind : Text, equipment : { kind : Text, toolId : Text } }
            , save : { ability : Text }
            , onFail :
              { kind : Text
              , condition : Text
              , duration : { amount : Natural, unit : Text }
              , repeatSave : { cadence : Text, onSuccess : Text }
              }
            }
        | trip :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , save : { ability : Text }
            , onFail : { kind : Text, condition : Text }
            , target : { maxSize : Text }
            }
        | withdraw :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , movement : { timing : Text, distance : { kind : Text }, opportunityAttacks : Text }
            }
        >.poison
        { id = "poison"
        , cost = { kind = "sneak_attack_damage_dice", dice = 1, dieSize = 6 }
        , requires =
          { kind = "equipment_on_person", equipment = { kind = "tool", toolId = "poisoners_kit" } }
        , save = { ability = "con" }
        , onFail =
          { kind = "apply_condition"
          , condition = "poisoned"
          , duration = { amount = 1, unit = "minute" }
          , repeatSave = { cadence = "end_of_target_turn", onSuccess = "end_condition" }
          }
        }
      , < poison :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , requires : { kind : Text, equipment : { kind : Text, toolId : Text } }
            , save : { ability : Text }
            , onFail :
              { kind : Text
              , condition : Text
              , duration : { amount : Natural, unit : Text }
              , repeatSave : { cadence : Text, onSuccess : Text }
              }
            }
        | trip :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , save : { ability : Text }
            , onFail : { kind : Text, condition : Text }
            , target : { maxSize : Text }
            }
        | withdraw :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , movement : { timing : Text, distance : { kind : Text }, opportunityAttacks : Text }
            }
        >.trip
        { id = "trip"
        , cost = { kind = "sneak_attack_damage_dice", dice = 1, dieSize = 6 }
        , save = { ability = "dex" }
        , onFail =
          { kind = "apply_condition"
          , condition = "prone"
          }
        , target = { maxSize = "large" }
        }
      , < poison :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , requires : { kind : Text, equipment : { kind : Text, toolId : Text } }
            , save : { ability : Text }
            , onFail :
              { kind : Text
              , condition : Text
              , duration : { amount : Natural, unit : Text }
              , repeatSave : { cadence : Text, onSuccess : Text }
              }
            }
        | trip :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , save : { ability : Text }
            , onFail : { kind : Text, condition : Text }
            , target : { maxSize : Text }
            }
        | withdraw :
            { id : Text
            , cost : { kind : Text, dice : Natural, dieSize : Natural }
            , movement : { timing : Text, distance : { kind : Text }, opportunityAttacks : Text }
            }
        >.withdraw
        { id = "withdraw"
        , cost = { kind = "sneak_attack_damage_dice", dice = 1, dieSize = 6 }
        , movement =
          { timing = "immediately_after_attack"
          , distance = { kind = "half_speed" }
          , opportunityAttacks = "does_not_provoke"
          }
        }
      ]
    }
  }
}
