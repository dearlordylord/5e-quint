-- Potion of Growth — SRD 5.2.1 magic item (potion, uncommon).
--
-- RAW:
--   "When you drink this potion, you gain the "enlarge" effect of the
--    Enlarge/Reduce spell for 10 minutes (no Concentration required)."
--
-- The Enlarge/Reduce spell's own record says what its effects are; this one
-- names the spell and which of its two effects the potion gives.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_growth"
      , name = "Potion of Growth"
      , rarity = "uncommon"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Growth"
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
              { kind = "timed"
              , value = { unit = "minute", amount = 10 }
              }
          , effects =
              [ { kind = "effect_of_spell"
                , spellId = "enlarge_reduce"
                , modeId = "enlarge"
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
