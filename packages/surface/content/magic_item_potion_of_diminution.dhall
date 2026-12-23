-- Potion of Diminution — SRD 5.2.1 magic item (potion, rare).
--
-- RAW:
--   "When you drink this potion, you gain the "reduce" effect of the
--    Enlarge/Reduce spell for 1d4 hours (no Concentration required)."
--
-- The Enlarge/Reduce spell's own record says what its effects are; this one
-- names the spell and which of its two effects the potion gives.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_diminution"
      , name = "Potion of Diminution"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Diminution"
          }

      , mechanics =
          { family = "consumable_effects"
          , activationCost = { kind = "bonus_action" }
          , recipient =
              { kind = "drink_or_administer"
              , administerRangeFeet = 5
              , requirement = "swallow"
              }
          , duration =
              { kind = "rolled_time"
              , amount = { dice = 1, dieSize = 4 }
              , unit = "hour"
              }
          , effects =
              [ { kind = "effect_of_spell"
                , spellId = "enlarge_reduce"
                , modeId = "reduce"
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
