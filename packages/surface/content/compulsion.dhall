-- Compulsion — SRD 5.2.1 Spell, level 4, Enchantment.
--
-- RAW (Spells / Compulsion):
--   "Each creature of your choice that you can see within range must
--    succeed on a Wisdom saving throw or have the Charmed condition
--    until the spell ends."
--   "For the duration, you can take a Bonus Action to designate a
--    direction that is horizontal to you. Each Charmed target must
--    use as much of its movement as possible to move in that
--    direction on its next turn, taking the safest route. After
--    moving in this way, a target repeats the save, ending the spell
--    on itself on a success."
--
-- save_gate Wis over any number of creatures. A failure gives Charmed and lets
-- the caster's Bonus Action direct where the creature moves on its next turn.
-- The repeat save comes after that movement. Concentration of up to 1 minute
-- bounds it. "That you can see", the safest route and how far the creature can
-- go in the direction are the table's to answer.

let Effect =
      { kind : Text
      , condition : Optional Text
      , whileCondition : Optional Text
      , designationCost : Optional Text
      , direction : Optional Text
      , timing : Optional Text
      , distance : Optional Text
      , route : Optional Text
      }

let noEffectFields : Effect =
      { kind = ""
      , condition = None Text
      , whileCondition = None Text
      , designationCost = None Text
      , direction = None Text
      , timing = None Text
      , distance = None Text
      , route = None Text
      }

let charmed : Effect =
      noEffectFields //  { kind = "apply_condition", condition = Some "charmed" }

let casterDirectedMovement : Effect =
      noEffectFields
        //  { kind = "caster_directed_movement"
            , whileCondition = Some "charmed"
            , designationCost = Some "bonus_action"
            , direction = Some "horizontal"
            , timing = Some "target_next_turn"
            , distance = Some "as_far_as_possible"
            , route = Some "safest_available"
            }

let compulsion =
      { kind = "spell"
      , id = "compulsion"
      , name = "Compulsion"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Compulsion"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "enchantment"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "compulsion_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "any_number"
                            , targetKinds = [ "creature" ]
                            }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects = [ charmed, casterDirectedMovement ]
                    }
                , onSuccess = { kind = "none" }
                , repeatSaves =
                    [ { cadence = "after_caster_directed_movement"
                      , onSuccess = "ends_on_target"
                      }
                    ]
                }
              ]
          }
      }

in  compulsion
