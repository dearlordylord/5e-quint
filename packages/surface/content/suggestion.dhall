-- Suggestion - SRD 5.2.1 Spell, level 2, Enchantment.
--
-- RAW clauses (Spells/Descriptions-S-Z#Suggestion, punctuation normalized to
-- ASCII):
--   "Casting Time: Action", "Range: 30 feet",
--   "Components: V, M (a drop of honey)",
--   "Duration: Concentration, up to 8 hours"
--   "You suggest a course of activity-described in no more than 25
--    words-to one creature you can see within range that can hear
--    and understand you."
--   "The suggestion must sound achievable and not involve anything
--    that would obviously deal damage to the target or its allies."
--   "The target must succeed on a Wisdom saving throw or have the
--    Charmed condition for the duration or until you or your allies
--    deal damage to the target."
--   "The Charmed target pursues the suggestion to the best of its
--    ability. The suggested activity can continue for the entire
--    duration, but if the suggested activity can be completed in a
--    shorter time, the spell ends for the target upon completing it."
--
-- Runtime boundary: the words of the suggestion, the judgment that it
-- sounds achievable and harmless, and how the target pursues it belong to
-- the table. The table also says whether the target hears and understands
-- the caster, and when the suggested activity is completed; the record
-- states both clauses so that the battle asks.

let suggestion =
      { kind = "spell"
      , id = "suggestion"
      , name = "Suggestion"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Suggestion"
          }

      , mechanics =
          { family = "activation"
          , level = 2
          , school = "enchantment"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 30 }
          , components = { v = True, s = False, m = Some "a drop of honey" }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "hour", amount = 8 }
              , earlyEnd =
                  [ { kind = "target_damaged_by_caster_or_ally" }
                  , { kind = "target_completes_suggested_activity" }
                  ]
              }
          , phases =
              [ { kind = "save_gate"
                , attachment =
                    { kind = "hole"
                    , holeId = "suggestion_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "one"
                            , targetKinds = [ "creature" ]
                            , visibility = "caster_can_see"
                            , comprehension = "hears_and_understands_caster"
                            }
                        }
                    }
                , ability = "wis"
                , dc = { kind = "caster_spell_save_dc" }
                , onFail =
                    { kind = "apply_condition"
                    , condition = "charmed"
                    , duration = "spell_duration"
                    }
                , onSuccess = { kind = "none" }
                }
              ]
          }
      }

in  suggestion
