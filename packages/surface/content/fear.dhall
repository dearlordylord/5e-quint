-- Fear — SRD 5.2.1 Spell, level 3, Illusion.
--
-- RAW (Spells / Descriptions E-L / Fear):
--   "Each creature in a 30-foot Cone must succeed on a Wisdom saving
--    throw or drop whatever it is holding and have the Frightened
--    condition for the duration."
--   "A Frightened creature takes the Dash action and moves away from
--    you by the safest route on each of its turns unless there is
--    nowhere to move. If the creature ends its turn in a space where
--    it doesn't have line of sight to you, the creature makes a
--    Wisdom saving throw. On a successful save, the spell ends on
--    that creature."
--
-- save_gate Wis over a 30-foot Cone from the caster. A failure drops the held
-- items, gives Frightened, and makes the creature Dash away on each of its
-- turns. The repeat save at the end of its turn is only made when the creature
-- has no line of sight to the caster. Concentration of up to 1 minute bounds it.

let Effect =
      { kind : Text
      , condition : Optional Text
      , whileCondition : Optional Text
      , action : Optional Text
      , direction : Optional Text
      , route : Optional Text
      , unavailable : Optional Text
      }

let noEffectFields : Effect =
      { kind = ""
      , condition = None Text
      , whileCondition = None Text
      , action = None Text
      , direction = None Text
      , route = None Text
      , unavailable = None Text
      }

let dropHeldItems : Effect = noEffectFields // { kind = "force_drop_item" }

let frightened : Effect =
      noEffectFields
        //  { kind = "apply_condition", condition = Some "frightened" }

let dashAwayEachTurn : Effect =
      noEffectFields
        //  { kind = "compelled_dash_away_each_turn"
            , whileCondition = Some "frightened"
            , action = Some "dash"
            , direction = Some "away_from_caster"
            , route = Some "safest_available"
            , unavailable = Some "nowhere_to_move"
            }

let fear =
      { kind = "spell"
      , id = "fear"
      , name = "Fear"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Fear"
          }

      , mechanics =
          { family = "activation"
          , level = 3
          , school = "illusion"
          , castingTime = { kind = "action" }
          , range = { kind = "self" }
          , components =
              { v = True
              , s = True
              , m = Some "a white feather"
              }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "area"
                    , shape = { kind = "cone", lengthFeet = 30 }
                    , origin = { kind = "self" }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects =
                        [ dropHeldItems, frightened, dashAwayEachTurn ]
                    }
                , onSuccess = { kind = "none" }
                , repeatSaves =
                    [ { cadence = "end_of_target_turn"
                      , onlyWhen = "target_lacks_line_of_sight_to_caster"
                      , onSuccess = "ends_on_target"
                      }
                    ]
                }
              ]
          }
      }

in  fear
