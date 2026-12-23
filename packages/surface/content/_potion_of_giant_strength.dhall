-- Potion of Giant Strength — SRD 5.2.1 magic item (potion, rarity varies).
--
-- RAW:
--   "When you drink this potion, your Strength score changes for 1 hour.
--    The type of giant determines the score (see the table below). The
--    potion has no effect on you if your Strength is equal to or greater
--    than that score."
--
-- The SRD's table names five potions with their own score and rarity, so each
-- is its own record. "No effect" at an equal or greater score is mode "floor".
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let GiantStrength : Type =
      { giant : Text, idSuffix : Text, score : Integer, rarity : Text }

in  λ(variant : GiantStrength) ->
      { kind = "magic_item"
      , id = "magic_item_potion_of_giant_strength_${variant.idSuffix}"
      , name = "Potion of Giant Strength (${variant.giant})"
      , rarity = variant.rarity
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Giant Strength"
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
              [ { kind = "set_ability_score"
                , ability = "str"
                , value = variant.score
                , mode = "floor"
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }
