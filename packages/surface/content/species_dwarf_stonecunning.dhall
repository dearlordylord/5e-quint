-- Stonecunning (Dwarf) — SRD 5.2.1 species trait.
--
-- RAW (character-origins.md:176-178, Dwarf):
--   "As a Bonus Action, you gain Tremorsense with a range of 60 feet for 10
--    minutes. You must be on a stone surface or touching a stone surface to
--    use this Tremorsense. The stone can be natural or worked.
--
--    You can use this Bonus Action a number of times equal to your
--    Proficiency Bonus, and you regain all expended uses when you finish a
--    Long Rest."
--
-- Encoding:
--   • Bonus Action ongoing feature, Proficiency Bonus uses per Long Rest
--   • fixed 10-minute lifecycle; the text gives no early end
--   • grant_sense tremorsense 60 ft, usable only while the bearer is on or
--     touching stone (requiresContactWith = stone)

let stonecunning =
      { kind = "species_trait"
      , id = "species_dwarf_stonecunning"
      , name = "Stonecunning"
      , species = "dwarf"
      , provenance =
        { kind = "srd-5.2.1", section = "character-origins.md:176-178" }
      , mechanics =
        { family = "activation"
        , activationCost.kind = "bonus_action"
        , resource = { kind = "use_count", cap.kind = "proficiency_bonus" }
        , resetCadence.kind = "long_rest"
        , ongoingFeature =
          { activationTiming = "activation_cost"
          , lifecycle =
            { kind = "fixed_duration"
            , duration = { unit = "minute", amount = 10 }
            , earlyEndConditions = [] : List Text
            }
          }
        , phases =
          [ { kind = "direct"
            , attachment.kind = "self"
            , effects =
              [ { kind = "grant_sense"
                , sense = "tremorsense"
                , rangeFeet = 60
                , requiresContactWith = "stone"
                }
              ]
            }
          ]
        }
      }

in  stonecunning
