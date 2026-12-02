-- Stone Shape - SRD 5.2.1 Spell, level 4, Transmutation.
--
-- The table adjudicates eligibility of the touched stone and the resulting
-- shape, including any object or terrain changes.

{ kind = "spell"
, id = "stone_shape"
, name = "Stone Shape"
, provenance =
    { kind = "srd-5.2.1"
    , section = "spells.md#Stone Shape"
    }
, mechanics =
    { family = "activation"
    , level = 4
    , school = "transmutation"
    , castingTime = { kind = "action" }
    , range = { kind = "touch" }
    , components = { v = True, s = True, m = "soft clay" }
    , duration = { kind = "instantaneous" }
    , phases =
        [ { kind = "direct"
          , attachment =
              { kind = "hole"
              , holeId = "touched_stone"
              , label = "touched stone object or section"
              , value =
                  { kind = "target"
                  , selection =
                      { mode = "one"
                      , targetKinds = [ "object", "location" ]
                      }
                  }
              }
          , effects =
              [ { kind = "shape_stone"
                , subject =
                    { object = { maximumSize = "medium" }
                    , section = { maximumDimensionFeet = 5 }
                    }
                , shape = "caster_chosen"
                , createdObject =
                    { maximumHinges = 2
                    , maximumLatches = 1
                    , finerMechanicalDetail = "impossible"
                    }
                }
              ]
          }
        ]
    }
}
