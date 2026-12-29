-- Potion of Healing — SRD 5.2.1 magic item (Common tier).
--
-- SRD 5.2.1 Equipment text:
--   "As a Bonus Action, you can drink it or administer it to another
--   creature within 5 feet of yourself. The creature that drinks the
--   magical red fluid in this vial regains 2d4 + 2 Hit Points."
--
-- The Potions of Healing family has four tiers (Common/Uncommon/Rare/
-- Very Rare); each tier is mechanically identical except for the dice
-- expression. This file encodes the base Common tier only. The other three
-- (greater/superior/supreme) are separate records made from
-- _potion_of_healing.dhall.

let potionOfHealing =
      { kind = "magic_item"
      , id = "potion_of_healing"
      , name = "Potion of Healing"
      , rarity = "common"
      -- SRD 5.2.1 equipment.md:1092-1094 and 1594: 50 GP.
      , costGp = 50.0
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "equipment.md:1596;magic-items.md:229"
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
              , expr = { dice = 2, dieSize = 4, flat = 2 }
              }
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potionOfHealing
