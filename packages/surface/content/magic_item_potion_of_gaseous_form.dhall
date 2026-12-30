-- Potion of Gaseous Form — SRD 5.2.1 magic item (potion, rare).
--
-- RAW:
--   "When you drink this potion, you gain the effect of the Gaseous Form
--    spell for 1 hour (no Concentration required) or until you end the
--    effect as a Bonus Action."
--
-- The Gaseous Form spell's own record says what its effect is; this one names
-- it, and says how the drinker ends it.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_gaseous_form"
      , name = "Potion of Gaseous Form"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Gaseous Form"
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
              , value = { unit = "hour", amount = 1 }
              , earlyEnd =
                  [ { kind = "dismissed_by_target", action = "bonus_action" } ]
              }
          , effects =
              [ { kind = "effect_of_spell", spellId = "gaseous_form" } ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
