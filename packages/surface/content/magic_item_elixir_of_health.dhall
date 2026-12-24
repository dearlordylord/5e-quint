-- Elixir of Health — SRD 5.2.1 magic item (potion, rare).
--
-- RAW:
--   "When you drink this potion, you are cured of all magical contagions. In
--    addition, the following conditions end on you: Blinded, Deafened,
--    Paralyzed, and Poisoned."
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let elixir =
      { kind = "magic_item"
      , id = "magic_item_elixir_of_health"
      , name = "Elixir of Health"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Elixir of Health"
          }

      , mechanics =
          { family = "consumable_restoration"
          , activationCost = { kind = "bonus_action" }
          , recipient =
              { kind = "drink_or_administer"
              , administerRangeFeet = 5
              , requirement = "swallow"
              }
          , effects =
              let Effect =
                    { kind : Text, condition : Optional (List Text) }

              in  [ { kind = "cure_magical_contagions"
                    , condition = None (List Text)
                    }
                  , { kind = "remove_condition"
                    , condition = Some
                        [ "blinded", "deafened", "paralyzed", "poisoned" ]
                    }
                  ] : List Effect
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  elixir
