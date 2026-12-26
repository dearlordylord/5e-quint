-- Raise Dead - SRD 5.2.1 Spell, level 5, Necromancy.
--
-- PARTIAL. The revival effect can't say these (SRD 5.2.1
-- spells.md:4482-4486):
--   • it neutralizes the poisons that affected the creature at death;
--   • it closes all mortal wounds;
--   • the returned creature takes a -4 penalty to D20 Tests, reduced by 1
--     at each Long Rest until it is 0.
-- The spell failing on a creature that lacks an integral body part is the
-- caster's procedure; the record only says parts are not restored.

let raiseDead =
      { kind = "spell"
      , id = "raise_dead"
      , name = "Raise Dead"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Raise Dead"
          }

      , mechanics =
          { family = "activation"
          , level = 5
          , school = "necromancy"
          , castingTime = { kind = "hours", amount = 1, ritual = False }
          , range = { kind = "touch" }
          , components =
              { v = True
              , s = True
              , m = "a diamond worth 500+ GP, which the spell consumes"
              , materialCostGp = 500
              , materialConsumed = True
              }
          , duration = { kind = "instantaneous" }
          , phases =
              [ { kind = "direct"
                , attachment =
                    { kind = "hole"
                    , holeId = "raise_dead_target"
                    , label = "dead creature"
                    , value =
                        { kind = "target"
                        , selection =
                            { mode = "one"
                            , targetKinds = [ "creature" ]
                            , stateFilter = [ "dead" ]
                            }
                        }
                    }
                , effects =
                    [ { kind = "revive_dead_creature"
                      , deathWindow = { unit = "day", amount = 10 }
                      , hitPoints = 1
                      , spiritConsent = "can_refuse"
                      -- SRD 5.2.1 spells.md:4480 excludes former Undead,
                      -- without excluding death from old age.
                      , excludedCreatureTypes = [ "undead" ]
                      , missingBodyParts = "not_restored"
                      , returningOngoingEffects =
                          { conditions = "preserve_if_duration_ongoing"
                          , magicalContagions =
                              "preserve_if_duration_ongoing"
                          , curses = "preserve_if_duration_ongoing"
                          , exhaustion = { kind = "reduce_by", amount = 1 }
                          , attunement = "ends"
                          }
                      }
                    ]
                }
              ]
          }
      }

in  raiseDead
