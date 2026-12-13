-- Elemental Fury — SRD 5.2.1 Druid level 7.
--
-- RAW (Classes / Druid / Level 7: Elemental Fury):
--   "You gain one of the following options of your choice."
--   "Potent Spellcasting. Add your Wisdom modifier to the damage you deal with
--   any Druid cantrip."
--   "Primal Strike. Once on each of your turns when you hit a creature with an
--   attack roll using a weapon or a Beast form's attack in Wild Shape, you can
--   cause the target to take an extra 1d8 Cold, Fire, Lightning, or Thunder
--   damage (choose when you hit)."
--
-- RAW (Classes / Druid / Level 15: Improved Elemental Fury):
--   "Potent Spellcasting. When you cast a Druid cantrip with a range of 10 feet
--   or greater, the spell's range increases by 300 feet."
--   "Primal Strike. The extra damage of your Primal Strike increases to 2d8."
--
-- Both improvements are carried by the chosen option from Druid level 15.
let Mechanics =
      < PrimalStrike :
          { family : Text
          , trigger :
              { kind : Text
              , on : Text
              , filter :
                  { anyOf :
                      List { attackSource : Text, target : Text, turn : Text }
                  }
              }
          , optional : Bool
          , usageLimit : { kind : Text }
          , effect :
              { kind : Text
              , damageType : { kind : Text, options : List Text }
              , dice :
                  { kind : Text
                  , dieSize : Natural
                  , dice : List { atLevel : Natural, count : Natural }
                  }
              }
          }
      | PotentSpellcasting :
          { family : Text
          , cantripSourceClassName : Text
          , ability : Text
          , improvement :
              { kind : Text
              , atClassLevel : Natural
              , minimumRangeFeet : Natural
              , rangeIncreaseFeet : Natural
              }
          }
      >

let primalStrike =
      Mechanics.PrimalStrike
        { family = "on_hit_trigger"
        , trigger =
          { kind = "attack_outcome"
          , on = "attack_hit"
          , filter.anyOf =
            [ { attackSource = "weapon", target = "creature", turn = "your_turn" }
            , { attackSource = "wild_shape_form_attack"
              , target = "creature"
              , turn = "your_turn"
              }
            ]
          }
        , optional = True
        , usageLimit.kind = "once_per_turn"
        , effect =
          { kind = "add_attack_damage_dice"
          , damageType =
            { kind = "choose_one_from", options = [ "cold", "fire", "lightning", "thunder" ] }
          , dice =
            { kind = "class_level_table"
            , dieSize = 8
            , dice = [ { atLevel = 7, count = 1 }, { atLevel = 15, count = 2 } ]
            }
          }
        }

let potentSpellcasting =
      Mechanics.PotentSpellcasting
        { family = "class_cantrip_damage_ability_modifier"
        , cantripSourceClassName = "druid"
        , ability = "wis"
        , improvement =
          { kind = "cantrip_range_increase"
          , atClassLevel = 15
          , minimumRangeFeet = 10
          , rangeIncreaseFeet = 300
          }
        }

in  { kind = "class_feature"
    , id = "druid_elemental_fury"
    , name = "Elemental Fury"
    , className = "druid"
    , acquiredAtLevel = 7
    , provenance =
      { kind = "srd-5.2.1"
      , section =
          "classes.md#Level 7: Elemental Fury; classes.md#Level 15: Improved Elemental Fury"
      }
    , mechanics =
      { family = "class_feature_acquisition_choice"
      , choiceKey = "elemental_fury"
      , timing = "class_feature_acquisition"
      , options =
        [ { id = "potent_spellcasting"
          , displayName = "Potent Spellcasting"
          , mechanics = potentSpellcasting
          }
        , { id = "primal_strike"
          , displayName = "Primal Strike"
          , mechanics = primalStrike
          }
        ]
      }
    }
