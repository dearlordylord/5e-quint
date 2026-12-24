-- Wand of Paralysis — SRD 5.2.1 magic item (rare, attunement: spellcaster).
--
-- RAW (magic-items.md):
--   "This wand has 7 charges. While holding it, you can take a Magic action to
--    expend 1 charge to cause a thin blue ray to streak from the tip toward a
--    creature you can see within 60 feet of yourself. The target must succeed
--    on a DC 15 Constitution saving throw or have the Paralyzed condition for
--    1 minute. At the end of each of the target's turns, it repeats the save,
--    ending the effect on itself on a success."
--   "Regaining Charges. The wand regains 1d6 + 1 expended charges daily at
--    dawn. If you expend the wand's last charge, roll 1d20. On a 1, the wand
--    crumbles into ashes and is destroyed."
--
-- The ray is the wand's own effect: no spell is cast.

let wand =
      { kind = "magic_item"
      , id = "magic_item_wand_of_paralysis"
      , name = "Wand of Paralysis"
      , rarity = "rare"
      , requiresAttunement = True
      , attunementRestriction = { kind = "spellcaster" }
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Wand of Paralysis"
          }

      , mechanics =
          { family = "shared_charge_pool"
          , pool =
              { kind = "charge_pool"
              , poolId = "charges"
              , cap = { kind = "fixed", uses = 7 }
              , recharge =
                  { kind = "dawn"
                  , regain =
                      { kind = "fixed"
                      , expr = { dice = 1, dieSize = 6, flat = 1 }
                      }
                  }
              }
          , activations =
              [ { activationId = "paralyzing_ray"
                , poolId = "charges"
                , chargeCost = 1
                , activationCost = { kind = "standard_action", action = "magic" }
                , condition = { kind = "holding_item" }
                , phase =
                    { kind = "save_gate"
                    , target =
                        { kind = "one_visible_creature_within_range"
                        , rangeFeet = 60
                        }
                    , ability = "con"
                    , dc = { kind = "fixed", dc = 15 }
                    , onFail =
                        { kind = "apply_condition"
                        , condition = "paralyzed"
                        , duration =
                            { kind = "timed"
                            , value = { unit = "minute", amount = 1 }
                            }
                        , repeatSave =
                            { cadence = "end_of_target_turn"
                            , onSuccess = "ends_on_target"
                            }
                        }
                    }
                }
              ]
          }
      , destruction =
          { kind = "last_charge_roll", die = 20, destroyOn = 1 }
      }

in  wand
