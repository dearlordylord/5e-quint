-- Large Form (Goliath) — SRD 5.2.1 species trait.
--
-- RAW (character-origins.md, Goliath):
--   "Starting at character level 5, you can change your size to Large as a
--    Bonus Action if you're in a big enough space. This transformation lasts
--    for 10 minutes or until you end it (no action required). For that
--    duration, you have Advantage on Strength checks, and your Speed
--    increases by 10 feet. Once you use this trait, you can't use it again
--    until you finish a Long Rest."
--
-- Encoding:
--   • acquiredAtCharacterLevel = 5
--   • Bonus Action ongoing feature, one use per Long Rest
--   • fixed 10-minute lifecycle that ends at will with no action
--   • set_size_category large, Advantage on Strength checks, and a 10-foot
--     Speed increase while it lasts
--
-- Whether the space is big enough is a table fact the battle asks for when
-- the trait is used.

let largeForm =
      { kind = "species_trait"
      , id = "species_goliath_large_form"
      , name = "Large Form"
      , species = "goliath"
      , acquiredAtCharacterLevel = 5
      , provenance =
          { kind = "srd-5.2.1"
          , section = "character-origins.md#Goliath"
          }
      , mechanics =
          { family = "activation"
          , activationCost = { kind = "bonus_action" }
          , resource = { kind = "use_count", cap = { kind = "fixed", uses = 1 } }
          , resetCadence = { kind = "long_rest" }
          , ongoingFeature =
              { activationTiming = "activation_cost"
              , actionRestrictions = [] : List Text
              , lifecycle =
                  { kind = "fixed_duration"
                  , duration = { unit = "minute", amount = 10 }
                  , earlyEndConditions = [] : List Text
                  , earlyEndArmorCategories = [] : List Text
                  , endsAtWill = "no_action"
                  }
              }
          , phases =
              [ { kind = "direct"
                , attachment = { kind = "self" }
                , effects =
                    [ { kind = "set_size_category"
                      , size = Some "large"
                      , mode = None Text
                      , on = None (List Text)
                      , abilityFilter = None (List Text)
                      , delta = None Natural
                      , unit = None Text
                      }
                    , { kind = "modify_roll_advantage"
                      , size = None Text
                      , mode = Some "advantage"
                      , on = Some [ "ability_check" ]
                      , abilityFilter = Some [ "str" ]
                      , delta = None Natural
                      , unit = None Text
                      }
                    , { kind = "modify_speed"
                      , size = None Text
                      , mode = None Text
                      , on = None (List Text)
                      , abilityFilter = None (List Text)
                      , delta = Some 10
                      , unit = Some "feet"
                      }
                    ]
                }
              ]
          }
      }

in  largeForm
