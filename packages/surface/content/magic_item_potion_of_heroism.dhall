-- Potion of Heroism — SRD 5.2.1 magic item (potion, rare).
--
-- RAW:
--   "When you drink this potion, you gain 10 Temporary Hit Points that
--    last for 1 hour. For the same duration, you are under the effect
--    of the Bless spell (no Concentration required)."
--
-- The Bless spell's own record says what its effect is; this one names it.
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_heroism"
      , name = "Potion of Heroism"
      , rarity = "rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Heroism"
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
              let Effect
                    : Type
                    = { kind : Text
                      , amount :
                          Optional
                            { kind : Text
                            , expr :
                                { dice : Natural
                                , dieSize : Natural
                                , flat : Natural
                                }
                            }
                      , spellId : Optional Text
                      }
              let temporaryHitPoints
                    : Effect
                    = { kind = "grant_temp_hp"
                      , amount =
                          Some
                            { kind = "fixed"
                            , expr = { dice = 0, dieSize = 1, flat = 10 }
                            }
                      , spellId = None Text
                      }
              let blessEffect
                    : Effect
                    = { kind = "effect_of_spell"
                      , amount =
                          None
                            { kind : Text
                            , expr :
                                { dice : Natural
                                , dieSize : Natural
                                , flat : Natural
                                }
                            }
                      , spellId = Some "bless"
                      }
              in  [ temporaryHitPoints, blessEffect ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
