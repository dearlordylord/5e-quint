-- Potion of Resistance — SRD 5.2.1 magic item (potion, uncommon).
--
-- RAW:
--   "When you drink this potion, you have Resistance to one type of
--    damage for 1 hour. The GM chooses the type or determines it
--    randomly by rolling on the following table."
--
-- The type belongs to the copy of the potion, as for a Ring of Resistance.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_resistance"
      , name = "Potion of Resistance"
      , rarity = "uncommon"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Resistance"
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
              [ { kind = "grant_resistance"
                , damageType =
                    { kind = "hole"
                    , holeId = "magic_item_potion_of_resistance_damage_type"
                    , label = "Damage Type (GM-determined at creation)"
                    , value =
                        { kind = "choice"
                        , label = "Damage Type (GM-determined at creation)"
                        , options =
                            [ "acid"
                            , "cold"
                            , "fire"
                            , "force"
                            , "lightning"
                            , "necrotic"
                            , "poison"
                            , "psychic"
                            , "radiant"
                            , "thunder"
                            ]
                        }
                    }
                }
              ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
