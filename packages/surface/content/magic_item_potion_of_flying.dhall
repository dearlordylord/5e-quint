-- Potion of Flying — SRD 5.2.1 magic item (potion, very rare).
--
-- RAW:
--   "When you drink this potion, you gain a Fly Speed equal to your
--    Speed for 1 hour and can hover. If you're in the air when the
--    potion wears off, you fall unless you have some other means of
--    staying aloft."
--
-- The fall needs no field of its own: it is what the end of any Fly Speed
-- does to a creature in the air.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_flying"
      , name = "Potion of Flying"
      , rarity = "very_rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Flying"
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
              }
          , effects =
              [ { kind = "grant_speed"
                , speedKind = "fly"
                , feet = { kind = "walk_speed" }
                , hover = True
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
