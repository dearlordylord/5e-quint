-- Nature's Ward (Druid L10), an SRD 5.2.1 Circle of the Land subclass feature.
--
-- RAW (classes.md:4544):
--   You are immune to the Poisoned condition, and you have Resistance to a
--   damage type associated with your current land choice in the Circle Spells
--   feature, as shown in the Nature's Ward table.
--
-- The Resistance's options are the Nature's Ward table (classes.md:4546-4570),
-- keyed by the land the Circle Spells feature retains after each Long Rest.

let LandResistance = { id : Text, displayName : Text, damageType : Text }

let LandResistanceTable =
      { kind : Text, holeId : Text, options : List LandResistance }

let Grant =
      { kind : Text
      , condition : Optional Text
      , damageType : Optional LandResistanceTable
      }

let naturesWard =
      { kind = "class_feature"
      , id = "druid_natures_ward"
      , name = "Nature's Ward"
      , className = "druid"
      , acquiredAtLevel = 10
      , provenance =
          { kind = "srd-5.2.1"
          , section = "classes.md#Level 10: Nature's Ward"
          }

      , mechanics =
          { family = "passive"
          , grants =
            [ { kind = "grant_condition_immunity"
              , condition = Some "poisoned"
              , damageType = None LandResistanceTable
              }
            , { kind = "grant_resistance"
              , condition = None Text
              , damageType = Some
                { kind = "same_table_choice_as"
                , holeId = "druid_circle_land"
                , options =
                  [ { id = "arid", displayName = "Arid", damageType = "fire" }
                  , { id = "polar", displayName = "Polar", damageType = "cold" }
                  , { id = "temperate"
                    , displayName = "Temperate"
                    , damageType = "lightning"
                    }
                  , { id = "tropical"
                    , displayName = "Tropical"
                    , damageType = "poison"
                    }
                  ]
                }
              }
            ]
            : List Grant
          }
      }

in  naturesWard
