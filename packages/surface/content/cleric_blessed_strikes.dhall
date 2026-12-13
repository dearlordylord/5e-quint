-- Blessed Strikes — SRD 5.2.1 Cleric level 7.
--
-- RAW (Classes / Cleric / Level 7: Blessed Strikes):
--   "You gain one of the following options of your choice."
--   "Divine Strike. Once on each of your turns when you hit a creature with an
--   attack roll using a weapon, you can cause the target to take an extra 1d8
--   Necrotic or Radiant damage (your choice)."
--   "Potent Spellcasting. Add your Wisdom modifier to the damage you deal with
--   any Cleric cantrip."
--
-- Level 14: Improved Blessed Strikes raises Divine Strike to 2d8, carried here
-- by the Cleric level table. Its Potent Spellcasting Temporary Hit Points are
-- not modeled yet.
let Mechanics =
      < DivineStrike :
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
          { family : Text, cantripSourceClassName : Text, ability : Text }
      >

let divineStrike =
      Mechanics.DivineStrike
        { family = "on_hit_trigger"
        , trigger =
          { kind = "attack_outcome"
          , on = "attack_hit"
          , filter.anyOf =
            [ { attackSource = "weapon", target = "creature", turn = "your_turn" }
            ]
          }
        , optional = True
        , usageLimit.kind = "once_per_turn"
        , effect =
          { kind = "add_attack_damage_dice"
          , damageType =
            { kind = "choose_one_from", options = [ "necrotic", "radiant" ] }
          , dice =
            { kind = "class_level_table"
            , dieSize = 8
            , dice = [ { atLevel = 7, count = 1 }, { atLevel = 14, count = 2 } ]
            }
          }
        }

let potentSpellcasting =
      Mechanics.PotentSpellcasting
        { family = "class_cantrip_damage_ability_modifier"
        , cantripSourceClassName = "cleric"
        , ability = "wis"
        }

in  { kind = "class_feature"
    , id = "cleric_blessed_strikes"
    , name = "Blessed Strikes"
    , className = "cleric"
    , acquiredAtLevel = 7
    , provenance =
      { kind = "srd-5.2.1"
      , section =
          "classes.md#Level 7: Blessed Strikes; classes.md#Level 14: Improved Blessed Strikes"
      }
    , mechanics =
      { family = "class_feature_acquisition_choice"
      , choiceKey = "blessed_strikes"
      , timing = "class_feature_acquisition"
      , options =
        [ { id = "divine_strike"
          , displayName = "Divine Strike"
          , mechanics = divineStrike
          }
        , { id = "potent_spellcasting"
          , displayName = "Potent Spellcasting"
          , mechanics = potentSpellcasting
          }
        ]
      }
    }
