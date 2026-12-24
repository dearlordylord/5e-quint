-- Potion of Vitality — SRD 5.2.1 magic item (potion, very rare).
--
-- RAW:
--   "When you drink this potion, it removes any Exhaustion levels you have and
--    ends the Poisoned condition on you. For the next 24 hours, you regain the
--    maximum number of Hit Points for any Hit Point Die you spend."
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let Duration : Type =
      { kind : Text, value : { unit : Text, amount : Natural } }

let Effect : Type =
      { kind : Text
      , levels : Optional Text
      , condition : Optional (List Text)
      , duration : Optional Duration
      }

let effect =
      { levels = None Text
      , condition = None (List Text)
      , duration = None Duration
      }

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_vitality"
      , name = "Potion of Vitality"
      , rarity = "very_rare"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Vitality"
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
                [ effect // { kind = "remove_exhaustion", levels = Some "all" }
                ,     effect
                  //  { kind = "remove_condition"
                      , condition = Some [ "poisoned" ]
                      }
                ,     effect
                  //  { kind = "maximize_hit_point_dice"
                      , duration = Some
                        { kind = "timed"
                        , value = { unit = "hour", amount = 24 }
                        }
                      }
                ]
              : List Effect
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
