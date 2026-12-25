-- Lay On Hands — SRD 5.2.1 Paladin level 1.
--
-- RAW (Classes / Paladin / Level 1: Lay On Hands):
--   "Your blessed touch can heal wounds. You have a pool of healing
--    power that replenishes when you finish a Long Rest. With that
--    pool, you can restore a total number of Hit Points equal to five
--    times your Paladin level.
--    As a Bonus Action, you can touch a creature (which could be
--    yourself) and draw power from the pool of healing to restore a
--    number of Hit Points to that creature, up to the maximum amount
--    remaining in the pool."
--
--   "You can also expend 5 Hit Points from the pool of healing power to
--    remove the Poisoned condition from the creature; those points don't
--    also restore Hit Points to the creature."
--
-- One use names the Hit Points it restores (up to the pool remainder) and
-- whether it also spends 5 points to remove Poisoned. The removal's
-- poolCost marks points that restore no Hit Points.

let layOnHands =
      { kind = "class_feature"
      , id = "paladin_lay_on_hands"
      , name = "Lay On Hands"
      , className = "paladin"
      , acquiredAtLevel = 1
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 1: Lay On Hands"
          }

      , mechanics =
          { family = "activation"
          , activationCost = { kind = "bonus_action" }
          , range = { kind = "touch" }
          , resource =
              { kind = "charge_pool"
              , cap =
                  { kind = "linear_per_level"
                  , axis = "class"
                  , base = 5
                  , perLevel = 5
                  , startingAtLevel = 1
                  }
              }
          , resetCadence = { kind = "long_rest" }
          , phases =
              [ { kind = "direct"
                , attachment =
                    { kind = "hole"
                    , holeId = "paladin_lay_on_hands_target"
                    , label = "target"
                    , value =
                        { kind = "target", selection = { mode = "one" } }
                    }
                , effects =
                    let PoolEffect
                        : Type
                        = { kind : Text
                          , target : Optional Text
                          , amount : Optional { kind : Text }
                          , condition : Optional Text
                          , poolCost : Optional Natural
                          }

                    in    [ { kind = "heal_hp"
                            , target = Some "target_creature"
                            , amount = Some { kind = "resource_spent" }
                            , condition = None Text
                            , poolCost = None Natural
                            }
                          , { kind = "remove_condition"
                            , target = None Text
                            , amount = None { kind : Text }
                            , condition = Some "poisoned"
                            , poolCost = Some 5
                            }
                          ]
                        : List PoolEffect
                }
              ]
          }
      }

in  layOnHands
