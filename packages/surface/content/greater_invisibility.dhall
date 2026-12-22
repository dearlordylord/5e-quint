-- Greater Invisibility — SRD 5.2.1 Spell, level 4, Illusion.
--
-- RAW (Spells / Descriptions E-L / Greater Invisibility):
--   "A creature you touch has the Invisible condition until the spell
--    ends."
--
-- No earlyEnd array: unlike Invisibility, the spell lasts when the target
-- attacks, deals damage or casts a spell. Battle runs it as the direct
-- condition that ends only with the spell.

let greaterInvisibility =
      { kind = "spell"
      , id = "greater_invisibility"
      , name = "Greater Invisibility"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Greater Invisibility"
          }

      , mechanics =
          { family = "activation"
          , level = 4
          , school = "illusion"
          , castingTime = { kind = "action" }
          , range = { kind = "touch" }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "concentration"
              , upTo = { unit = "minute", amount = 1 }
              }
          , phases =
              [ { kind = "direct"
                , attachment =
                    { kind = "hole"
                    , holeId = "greater_invisibility_target"
                    , label = "target"
                    , value =
                        { kind = "target"
                        , selection = { mode = "one" }
                        }
                    }
                , effects =
                    [ { kind = "apply_condition"
                      , condition = "invisible"
                      }
                    ]
                }
              ]
          }
      }

in  greaterInvisibility
