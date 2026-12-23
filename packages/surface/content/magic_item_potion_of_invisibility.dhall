-- Potion of Invisibility — SRD 5.2.1 magic item (potion, rare).
--
-- RAW:
--   "When you drink the potion, you have the Invisible condition for
--    1 hour. The effect ends early if you make an attack roll, deal
--    damage, or cast a spell."
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_invisibility"
      , name = "Potion of Invisibility"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Invisibility"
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
                  [ { kind = "target_makes_attack_roll" }
                  , { kind = "target_deals_damage" }
                  , { kind = "target_casts_spell" }
                  ]
              }
          , effects =
              [ { kind = "apply_condition", condition = "invisible" } ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
