-- Confusion - SRD 5.2.1 Spell, level 4, Enchantment.
--
-- RAW (Spells/Descriptions-A-D#Confusion):
--   "Each creature in a 10-foot-radius Sphere centered on a point you
--    choose within range must succeed on a Wisdom saving throw, or that
--    target can't take Bonus Actions or Reactions and must roll 1d10 at the
--    start of each of its turns to determine its behavior for that turn,
--    consulting the table below."
--   "1: The target doesn't take an action, and it uses all its movement to
--    move. Roll 1d4 for the direction: 1, north; 2, east; 3, south; or 4,
--    west."
--   "2-6: The target doesn't move or take actions."
--   "7-8: The target doesn't move, and it takes the Attack action to make
--    one melee attack against a random creature within reach. If none are
--    within reach, the target takes no action."
--   "9-10: The target chooses its behavior."
--   "At the end of each of its turns, an affected target repeats the save,
--    ending the spell on itself on a success."
--   "Using a Higher-Level Spell Slot. The Sphere's radius increases by 5
--    feet for each spell slot level above 4."

let Die : Type = { dice : Natural, dieSize : Natural }

let Behavior : Type =
      { fromRoll : Natural
      , behavior : Text
      , directionRoll : Optional Die
      , directions : Optional (List Text)
      }

let behaviorWithoutDirection =
      \(fromRoll : Natural) ->
      \(behavior : Text) ->
        { fromRoll, behavior }
          //  { directionRoll = None Die, directions = None (List Text) }

let behaviors
    : List Behavior
    = [ { fromRoll = 1
        , behavior = "move_in_rolled_direction"
        , directionRoll = Some { dice = 1, dieSize = 4 }
        , directions = Some [ "north", "east", "south", "west" ]
        }
      , behaviorWithoutDirection 2 "no_movement_or_action"
      , behaviorWithoutDirection 7 "one_melee_attack_against_random_creature"
      , behaviorWithoutDirection 9 "target_chooses"
      ]

let ConfusionEffect : Type =
      { kind : Text
      , actions : Optional (List Text)
      , timing : Optional Text
      , roll : Optional Die
      , behaviors : Optional (List Behavior)
      }

let noBonusActionsOrReactions
    : ConfusionEffect
    = { kind = "restrict_action_usage"
      , actions = Some [ "bonus_action", "reaction" ]
      , timing = None Text
      , roll = None Die
      , behaviors = None (List Behavior)
      }

let rolledBehavior
    : ConfusionEffect
    = { kind = "roll_turn_behavior"
      , actions = None (List Text)
      , timing = Some "start_of_target_turn"
      , roll = Some { dice = 1, dieSize = 10 }
      , behaviors = Some behaviors
      }

let confusion =
      { kind = "spell"
      , id = "confusion"
      , name = "Confusion"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Confusion"
          }
      , mechanics =
          { family = "activation"
          , level = 4
          , school = "enchantment"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 90 }
          , components = { v = True, s = True, m = "three nut shells" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "confusion_sphere"
                    , label = "spell sphere"
                    , value =
                        { kind = "area"
                        , shape =
                            { kind = "sphere"
                            , radiusFeet =
                                { kind = "linear_per_level"
                                , axis = "slot"
                                , base = 10
                                , perLevel = 5
                                , startingAtLevel = 4
                                }
                            }
                        , origin = { kind = "point_within_range" }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "composite"
                    , effects = [ noBonusActionsOrReactions, rolledBehavior ]
                    }
                , onSuccess = { kind = "none" }
                , repeatSaves =
                    [ { cadence = "end_of_target_turn"
                      , onSuccess = "ends_on_target"
                      }
                    ]
                }
              ]
          }
      }

in  confusion
