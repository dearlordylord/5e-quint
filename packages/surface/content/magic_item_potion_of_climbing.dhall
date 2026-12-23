-- Potion of Climbing — SRD 5.2.1 magic item (potion, common).
--
-- RAW:
--   "When you drink this potion, you gain a Climb Speed equal to your
--    Speed for 1 hour. During this time, you have Advantage on Strength
--    (Athletics) checks to climb."
--
-- magic-items.md "Using a Potion": drinking it or administering it to another
-- creature takes a Bonus Action, and it is used up.

let Effect
    : Type
    = { kind : Text
      , speedKind : Optional Text
      , feet : Optional { kind : Text }
      , mode : Optional Text
      , on : Optional (List Text)
      , abilityCheckTrigger : Optional { kind : Text }
      , skillFilter : Optional { kind : Text, skills : List Text }
      }

let climbSpeed
    : Effect
    = { kind = "grant_speed"
      , speedKind = Some "climb"
      , feet = Some { kind = "walk_speed" }
      , mode = None Text
      , on = None (List Text)
      , abilityCheckTrigger = None { kind : Text }
      , skillFilter = None { kind : Text, skills : List Text }
      }

let climbCheckAdvantage
    : Effect
    = { kind = "modify_roll_advantage"
      , speedKind = None Text
      , feet = None { kind : Text }
      , mode = Some "advantage"
      , on = Some [ "ability_check" ]
      , abilityCheckTrigger = Some { kind = "climb" }
      , skillFilter = Some { kind = "fixed", skills = [ "athletics" ] }
      }

let potion =
      { kind = "magic_item"
      , id = "magic_item_potion_of_climbing"
      , name = "Potion of Climbing"
      , rarity = "common"
      , requiresAttunement = False
      , provenance =
          { kind = "srd-5.2.1"
          , section = "magic-items.md#Potion of Climbing"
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
              [ climbSpeed, climbCheckAdvantage ]
          }
      , destruction = { kind = "permanent_on_empty" }
      }

in  potion
