-- Potion of Poison — SRD 5.2.1 magic item (potion, uncommon).
--
-- RAW:
--   "This concoction looks, smells, and tastes like a Potion of Healing or
--    another beneficial potion. However, it is actually poison masked by
--    illusion magic. Identify reveals its true nature.
--    If you drink this potion, you take 4d6 Poison damage and must succeed on a
--    DC 13 Constitution saving throw or have the Poisoned condition for 1 hour."
--
-- What the potion passes for is left to the table.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_poison"
      , name = "Potion of Poison"
      , rarity = "uncommon"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Poison"
          }

      , mechanics =
          { family = "consumable_poison"
          , activationCost = { kind = "bonus_action" }
          , recipient =
              { kind = "drink_or_administer"
              , administerRangeFeet = 5
              , requirement = "swallow"
              }
          , damage =
              { amount = { kind = "fixed", expr = { dice = 4, dieSize = 6 } }
              , damageType = "poison"
              }
          , savingThrow =
              { ability = "con"
              , dc = { kind = "fixed", dc = 13 }
              , onFail =
                  { kind = "apply_condition"
                  , condition = "poisoned"
                  , duration =
                      { kind = "timed"
                      , value = { unit = "hour", amount = 1 }
                      }
                  }
              }
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
