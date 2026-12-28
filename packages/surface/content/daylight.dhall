-- Daylight — SRD 5.2.1, Level 3 Evocation.
--
-- RAW (Spells/Descriptions-A-D#Daylight):
--   "For the duration, sunlight spreads from a point within range and
--    fills a 60-foot-radius Sphere. The sunlight's area is Bright Light
--    and sheds Dim Light for an additional 60 feet."
--   "Alternatively, you cast the spell on an object that isn't being
--    worn or carried, causing the sunlight to fill a 60-foot Emanation
--    originating from that object. Covering that object with something
--    opaque blocks the sunlight."
--   "If any of this spell's area overlaps with an area of Darkness
--    created by a spell of level 3 or lower, that other spell is
--    dispelled."
--
-- Family: ongoing_effect (Timed, 1 hour, no concentration).
-- Attachment: area (sphere r=60) from a point within range, or as an
-- Emanation from an object that isn't being worn or carried.
-- Operations:
--   1. passive → emit_bright_and_dim_illumination (bright 60 ft + dim 60 ft
--      beyond); the Bright Light is sunlight.
--   2. passive → end_overlapping_spell_created_darkness (max spell level 3).
--
-- Opaque cover over the object is a fact about the table's light, like the
-- same sentence in Light: the record keeps only the prose above.

let OperationEffect =
      { kind : Text
      , brightRadiusFeet : Optional Natural
      , dimAdditionalFeet : Optional Natural
      , sunlight : Optional Bool
      , maxSpellLevel : Optional Natural
      }

let defaultOperationEffect : OperationEffect =
      { kind = ""
      , brightRadiusFeet = None Natural
      , dimAdditionalFeet = None Natural
      , sunlight = None Bool
      , maxSpellLevel = None Natural
      }

let daylight =
      { kind = "spell"
      , id = "daylight"
      , name = "Daylight"
      , provenance =
          { kind = "srd-5.2.1"
          , section = "spells.md#Daylight"
          }

      , mechanics =
          { family = "ongoing_effect"
          , level = 3
          , school = "evocation"
          , castingTime = { kind = "action" }
          , range = { kind = "point", feet = 60 }
          , components = { v = True, s = True, m = False }
          , duration =
              { kind = "timed"
              , value = { unit = "hour", amount = 1 }
              }
          , attachment =
              { kind = "hole"
              , holeId = "daylight_origin"
              , label = "spell origin point or object"
              , value =
                  { kind = "area"
                  , shape = { kind = "sphere", radiusFeet = 60 }
                  , origin =
                      { kind = "point_or_object_within_range"
                      , objectTargetRelation = "not_worn_or_carried"
                      }
                  }
              }
          , operations =
              [ { trigger = { kind = "passive" }
                , effect =
                    defaultOperationEffect // { kind =
                        "emit_bright_and_dim_illumination"
                    , brightRadiusFeet = Some 60
                    , dimAdditionalFeet = Some 60
                    , sunlight = Some True
                    }
                }
              , { trigger = { kind = "passive" }
                , effect =
                    defaultOperationEffect // { kind =
                        "end_overlapping_spell_created_darkness"
                    , maxSpellLevel = Some 3
                    }
                }
              ]
          }
      }

in  daylight
