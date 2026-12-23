-- Freedom of Movement — SRD 5.2.1 Spell, level 4, Abjuration.
--
-- RAW (Spells / Descriptions E-L / Freedom of Movement):
--   "You touch a willing creature. For the duration, the target's
--    movement is unaffected by Difficult Terrain, and spells and other
--    magical effects can neither reduce the target's Speed nor cause
--    the target to have the Paralyzed or Restrained conditions. The
--    target also has a Swim Speed equal to its Speed."
--   "In addition, the target can spend 5 feet of movement to
--    automatically escape from nonmagical restraints, such as
--    manacles or a creature imposing the Grappled condition on it."
--   "Using a Higher-Level Spell Slot. You can target one additional
--    creature for each spell slot level above 4."
--
-- Encoded:
--   • composite { ignore_difficult_terrain,
--                 block_magical_speed_reduction,
--                 block_magical_condition paralyzed,
--                 block_magical_condition restrained,
--                 grant_speed swim (walk_speed),
--                 escape_nonmagical_restraints (5 feet) }
--     — the "block_magical_…" atoms carry the spell's source: "spells
--     and other magical effects". They are not grant_condition_immunity,
--     which would also block a nonmagical Restrained or Paralyzed.
--     — "Swim Speed equal to its Speed" rides the §A14 LinkedSpeed
--     widening (second pressure case; spider_climb is the primary
--     validation ref).
--   • TargetSelection.choose_up_to with SlotScaling base=1, +1/slot,
--     of willing creatures.

let freedomOfMovement =
      { kind = "spell"
      , id = "freedom_of_movement"
      , name = "Freedom of Movement"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Freedom of Movement"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "abjuration"
          , castingTime = { kind = "action" }
          , range = { kind = "touch" }
          , components =
              { v = True
              , s = True
              , m = Some "a leather strap"
              }
          , duration =
              { kind = "timed"
              , value = { unit = "hour", amount = 1 }
              }
          , phases =
              let LinkedSpeed
                    : Type
                    = { kind : Text }
              let CompEffect
                    : Type
                    = { kind : Text
                      , condition : Optional Text
                      , speedKind : Optional Text
                      , feet : Optional LinkedSpeed
                      , movementCostFeet : Optional Natural
                      }
              let ignoreDifficultTerrain
                    : CompEffect
                    = { kind = "ignore_difficult_terrain"
                      , condition = None Text
                      , speedKind = None Text
                      , feet = None LinkedSpeed
                      , movementCostFeet = None Natural
                      }
              let blockSpeedReduction
                    : CompEffect
                    = { kind = "block_magical_speed_reduction"
                      , condition = None Text
                      , speedKind = None Text
                      , feet = None LinkedSpeed
                      , movementCostFeet = None Natural
                      }
              let blockParalyzed
                    : CompEffect
                    = { kind = "block_magical_condition"
                      , condition = Some "paralyzed"
                      , speedKind = None Text
                      , feet = None LinkedSpeed
                      , movementCostFeet = None Natural
                      }
              let blockRestrained
                    : CompEffect
                    = { kind = "block_magical_condition"
                      , condition = Some "restrained"
                      , speedKind = None Text
                      , feet = None LinkedSpeed
                      , movementCostFeet = None Natural
                      }
              let swimSpeed
                    : CompEffect
                    = { kind = "grant_speed"
                      , condition = None Text
                      , speedKind = Some "swim"
                      , feet = Some { kind = "walk_speed" }
                      , movementCostFeet = None Natural
                      }
              let escapeRestraints
                    : CompEffect
                    = { kind = "escape_nonmagical_restraints"
                      , condition = None Text
                      , speedKind = None Text
                      , feet = None LinkedSpeed
                      , movementCostFeet = Some 5
                      }
              in  [ { kind = "direct"
                    , attachment =
                        { kind = "hole"
                        , holeId = "freedom_of_movement_target"
                        , label = "target"
                        , value =
                            { kind = "target"
                            , selection =
                                { mode = "choose_up_to"
                                , count =
                                    { kind = "linear"
                                    , base = 1
                                    , perSlotAboveBase = 1
                                    , baseLevel = 4
                                    }
                                , targetKinds = [ "creature" ]
                                , disposition = "willing"
                                }
                            }
                        }
                    , effects =
                        [ { kind = "composite"
                          , effects =
                              [ ignoreDifficultTerrain
                              , blockSpeedReduction
                              , blockParalyzed
                              , blockRestrained
                              , swimSpeed
                              , escapeRestraints
                              ]
                          }
                        ]
                    }
                  ]
          }
      }

in  freedomOfMovement
