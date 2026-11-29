-- Draconic Flight (Dragonborn) — SRD 5.2.1 species trait.
--
-- RAW (character-origins.md, Dragonborn):
--   "When you reach character level 5, you can channel draconic magic to
--    give yourself temporary flight. As a Bonus Action, you sprout spectral
--    wings on your back that last for 10 minutes or until you retract the
--    wings (no action required) or have the Incapacitated condition. During
--    that time, you have a Fly Speed equal to your Speed. Your wings appear
--    to be made of the same energy as your Breath Weapon. Once you use this
--    trait, you can't use it again until you finish a Long Rest."
--
-- Encoding:
--   • acquiredAtCharacterLevel = 5
--   • Bonus Action ongoing feature, one use per Long Rest
--   • fixed 10-minute lifecycle that ends early on Incapacitated, or at
--     will with no action
--   • grant_speed { speedKind = fly, feet = walk_speed } while it lasts
--
-- The wings' look is presentation and is not encoded.

let draconicFlight =
      { kind = "species_trait"
      , id = "species_dragonborn_draconic_flight"
      , name = "Draconic Flight"
      , species = "dragonborn"
      , acquiredAtCharacterLevel = 5
      , provenance =
          { kind = "srd-5.2.1"
          , section = "character-origins.md#Dragonborn"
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
                  , earlyEndConditions = [ "incapacitated" ]
                  , earlyEndArmorCategories = [] : List Text
                  , endsAtWill = "no_action"
                  }
              }
          , phases =
              [ { kind = "direct"
                , attachment = { kind = "self" }
                , effects =
                    [ { kind = "grant_speed"
                      , speedKind = "fly"
                      , feet = { kind = "walk_speed" }
                      }
                    ]
                }
              ]
          }
      }

in  draconicFlight
