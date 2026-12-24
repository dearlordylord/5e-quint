-- Potion of Healing — SRD 5.2.1 magic item (potion, rarity varies).
--
-- RAW:
--   "You regain Hit Points when you drink this potion. The number of Hit
--    Points depends on the potion's rarity, as shown in the table below."
--
-- The SRD's table names four potions with their own dice and rarity, so each is
-- its own record. The common one is magic_item_potions_of_healing.dhall.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let Healing : Type = { tier : Text, rarity : Text, dice : Natural, flat : Natural }

in  λ(variant : Healing) ->
      { kind = "magic_item"
      , id = "magic_item_potion_of_healing_${variant.tier}"
      , name = "Potion of Healing (${variant.tier})"
      , rarity = variant.rarity
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potions of Healing"
          }

      , mechanics =
          { family = "consumable_healing"
          , activationCost = { kind = "bonus_action" }
          , recipient =
              { kind = "drink_or_administer"
              , administerRangeFeet = 5
              , requirement = "swallow"
              }
          , amount =
              { kind = "fixed"
              , expr = { dice = variant.dice, dieSize = 4, flat = variant.flat }
              }
          }
      , destruction = { kind = "permanent_on_empty" }
      }
