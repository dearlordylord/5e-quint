-- Potion of Speed — SRD 5.2.1 magic item (potion, very rare).
--
-- RAW:
--   "When you drink this potion, you gain the effect of the Haste spell
--    for 1 minute (no Concentration required) without suffering the wave
--    of lethargy that typically occurs when the effect ends."
--
-- The Haste spell's own record says what its effect is; this one names it, and
-- leaves out what that spell does to its target when it ends.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_speed"
      , name = "Potion of Speed"
      , rarity = "very_rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Speed"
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
              , value = { unit = "minute", amount = 1 }
              }
          , effects =
              [ { kind = "effect_of_spell"
                , spellId = "haste"
                , aftermath = "none"
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
